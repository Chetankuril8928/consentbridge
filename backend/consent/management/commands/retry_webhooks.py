"""Management command to process due webhook retries (one-shot or worker loop)."""
import time

from django.core.management.base import BaseCommand

from consent.webhooks import process_due_retries


class Command(BaseCommand):
    help = "Process due webhook deliveries in pending/retrying state."

    def add_arguments(self, parser):
        parser.add_argument(
            "--loop",
            action="store_true",
            help="Run continuously as a background retry worker.",
        )
        parser.add_argument(
            "--interval",
            type=int,
            default=30,
            help="Seconds to sleep between polling cycles when --loop is set (default: 30).",
        )

    def handle(self, *args, **options):
        run_loop = options["loop"]
        interval = max(5, options["interval"])

        if not run_loop:
            processed = process_due_retries()
            self.stdout.write(self.style.SUCCESS(f"Processed {processed} due webhook delivery(ies)."))
            return

        self.stdout.write(self.style.SUCCESS(f"Starting webhook retry worker (interval={interval}s)..."))
        while True:
            processed = process_due_retries()
            if processed:
                self.stdout.write(f"Processed {processed} due webhook delivery(ies).")
            time.sleep(interval)
