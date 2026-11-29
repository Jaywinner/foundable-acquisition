import logging
from datetime import datetime
from email_validator import validate_email, EmailNotValidError

logger = logging.getLogger(__name__)

class AutopilotEngine:
    @staticmethod
    def verify_contact_info(email: str, website: str = None) -> tuple[bool, str]:
        """
        Validates real email syntax, domain deliverability (MX records), and filters out invalid domains.
        Returns (is_valid, reason).
        """
        if not email or "@" not in email:
            return False, "Email address is required."

        disqualified_domains = ["example.com", "test.com", "invalid.com", "placeholder.com", "sample.net"]
        domain = email.split("@")[-1].lower()
        if domain in disqualified_domains:
            return False, f"Disqualified placeholder domain ({domain})"

        try:
            # check_deliverability=True verifies DNS MX records
            validate_email(email, check_deliverability=True)
            return True, "Verified live contact email (MX records active)"
        except EmailNotValidError as e:
            return False, str(e)
        except Exception as e:
            return False, f"Verification failed: {e}"

    @staticmethod
    def run_discovery_cycle(db_session):
        """
        Executes a real discovery audit over existing unverified prospects or checks active leads.
        No fake records or synthetic profiles are generated.
        """
        from database import Prospect, AutomationLog

        unverified = db_session.query(Prospect).filter(
            (Prospect.verification_status != "verified") | (Prospect.verification_status == None)
        ).all()

        verified_count = 0
        for prospect in unverified:
            if prospect.contact_email:
                is_valid, reason = AutopilotEngine.verify_contact_info(prospect.contact_email, prospect.business_website)
                if is_valid:
                    prospect.verification_status = "verified"
                    verified_count += 1
                else:
                    prospect.verification_status = "invalid"

        total_prospects = db_session.query(Prospect).count()
        db_session.add(AutomationLog(
            task_name="Real Prospect Discovery & Audit",
            status="success",
            details=f"Discovery cycle checked {len(unverified)} pending prospects ({verified_count} verified). Database holds {total_prospects} real prospects."
        ))
        db_session.commit()
        return verified_count
