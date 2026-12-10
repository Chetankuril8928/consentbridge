from django.contrib import admin
from .models import (
    ApiKey,
    AuditLog,
    Company,
    ConsentEvent,
    ConsentRecord,
    ContactInquiry,
    DataPrincipal,
    NoticeVersion,
    PrincipalMagicToken,
    Purpose,
    User,
    WebhookDelivery,
    WebhookEndpoint,
)

admin.site.register(Company)
admin.site.register(User)
admin.site.register(ApiKey)
admin.site.register(Purpose)
admin.site.register(NoticeVersion)
admin.site.register(DataPrincipal)
admin.site.register(PrincipalMagicToken)
admin.site.register(ConsentRecord)
admin.site.register(ConsentEvent)
admin.site.register(WebhookEndpoint)
admin.site.register(WebhookDelivery)
admin.site.register(AuditLog)
admin.site.register(ContactInquiry)
