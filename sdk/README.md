# ConsentBridge JavaScript SDK

Zero-framework embeddable consent preference widget (`consentbridge.js`) rendered inside a Shadow DOM root so host site styles never collide.

## Quick Embed

```html
<script src="http://localhost:8000/sdk/consentbridge.js"></script>
<script>
  ConsentBridge.init({
    publishableKey: "pk_live_retailmart_demo_key_001",
    apiBaseUrl: "http://localhost:8000/api/v1",
    externalRef: "CUST-1001",
    email: "ananya.sharma@example.demo",
    onSaved: function (result) {
      console.log("Recorded notice version:", result.notice_version_number);
    }
  });
</script>
```

## Notes

- Publishable keys (`pk_...`) are restricted to origins registered on the API key in the Company Admin console.
- Only purposes whose `legal_basis` is `consent` are rendered as interactive choice toggles; other legal bases (`contract`, `legal_obligation`, `legitimate_interest`) appear as informational disclosures.
