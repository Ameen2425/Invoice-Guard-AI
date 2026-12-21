from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

User = get_user_model()


class Command(BaseCommand):
    help = 'Create or update an Accounts Payable staff user cleanly via CLI arguments.'

    def add_arguments(self, parser):
        parser.add_argument('--username', required=True)
        parser.add_argument('--email', required=True)
        parser.add_argument('--password', required=True)
        parser.add_argument('--role', default=User.ROLE_ADMIN, choices=[User.ROLE_ADMIN, User.ROLE_CLERK, User.ROLE_REVIEWER])
        parser.add_argument('--first-name', default='')
        parser.add_argument('--last-name', default='')

    def handle(self, *args, **options):
        user, created = User.objects.get_or_create(
            username=options['username'],
            defaults={
                'email': options['email'],
                'role': options['role'],
                'first_name': options['first_name'],
                'last_name': options['last_name'],
                'is_staff': options['role'] == User.ROLE_ADMIN,
                'is_superuser': options['role'] == User.ROLE_ADMIN,
            },
        )
        user.email = options['email']
        user.role = options['role']
        if options['first_name']:
            user.first_name = options['first_name']
        if options['last_name']:
            user.last_name = options['last_name']
        user.is_staff = options['role'] == User.ROLE_ADMIN
        user.is_superuser = options['role'] == User.ROLE_ADMIN
        user.set_password(options['password'])
        user.save()
        verb = 'Created' if created else 'Updated'
        self.stdout.write(self.style.SUCCESS(f'{verb} user "{user.username}" ({user.role}).'))
