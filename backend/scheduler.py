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
            print("[Autopilot] Running autonomous Lane 3 buyer discovery & Gemini fact-check...")
            res = AutopilotEngine.run_discovery_cycle(db)
            print(f"[Autopilot] Discovery cycle complete. Qualified: {res.get('qualified_count', 0)}, Watchlist: {res.get('watchlist_count', 0)}.")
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
