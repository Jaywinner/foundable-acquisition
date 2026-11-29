from apscheduler.schedulers.background import BackgroundScheduler
from database import SessionLocal, UserSettings, DailyReportRecord, Prospect, AutomationLog
from agents import AutopilotEngine
from datetime import datetime

scheduler = BackgroundScheduler()

def scheduled_discovery_job():
    db = SessionLocal()
    try:
        settings = db.query(UserSettings).first()
        if settings and settings.autopilot_enabled and not settings.emergency_stop:
            print("[Autopilot] Running scheduled discovery verification...")
            verified_count = AutopilotEngine.run_discovery_cycle(db)
            print(f"[Autopilot] Verified {verified_count} prospects.")

            today_str = datetime.utcnow().strftime("%Y-%m-%d")
            report = db.query(DailyReportRecord).filter(DailyReportRecord.report_date == today_str).first()
            total_count = db.query(Prospect).count()
            hot_count = db.query(Prospect).filter(Prospect.lead_classification == "HOT").count()
            sent_count = db.query(Prospect).filter(Prospect.email_status == "sent").count()
            replies_count = db.query(Prospect).filter(Prospect.reply_status != "none").count()

            if not report:
                report = DailyReportRecord(
                    report_date=today_str,
                    queries_executed=0,
                    sources_investigated=0,
                    businesses_discovered=total_count,
                    duplicates_removed=0,
                    prospects_researched=total_count,
                    hot_leads=hot_count,
                    strong_opportunities=0,
                    emails_generated=total_count,
                    emails_sent=sent_count,
                    replies_received=replies_count,
                    summary_text=f"Autopilot verified {verified_count} prospect emails. Total active prospects: {total_count}."
                )
                db.add(report)
            else:
                report.businesses_discovered = total_count
                report.hot_leads = hot_count
                report.emails_sent = sent_count
                report.replies_received = replies_count
                report.summary_text = f"Autopilot verified {verified_count} prospect emails. Total active prospects: {total_count}."
            db.commit()
    except Exception as e:
        print(f"[Autopilot Error] {e}")
    finally:
        db.close()

def start_scheduler():
    if not scheduler.running:
        scheduler.add_job(scheduled_discovery_job, 'interval', hours=4, id='autopilot_discovery', replace_existing=True)
        scheduler.start()
        print("[Scheduler] APScheduler started successfully.")

def shutdown_scheduler():
    if scheduler.running:
        scheduler.shutdown()
        print("[Scheduler] APScheduler shutdown.")
