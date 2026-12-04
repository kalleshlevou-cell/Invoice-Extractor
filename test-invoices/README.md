# Test Invoices

This directory contains sample invoices for testing the extraction tool.

## Creating Test Invoices

You can:
1. Use the HTML templates in this folder to generate printable invoices
2. Download sample invoices from invoice template websites
3. Create your own invoices in Word/Google Docs and export as PDF
4. Take photos of real invoices (with sensitive data redacted)

## Recommended Test Cases

1. **Clean Invoice** - Computer-generated, high resolution
2. **Scanned Invoice** - Physical invoice scanned at 300 DPI
3. **Photo Invoice** - Mobile phone photo with moderate quality
4. **Skewed Invoice** - Scan with 5-10° rotation
5. **Handwritten Invoice** - Contains handwritten amounts
6. **Poor Quality** - Low resolution, faded, or damaged
7. **Multi-line Items** - Invoice with 10+ line items
8. **Non-GBP Currency** - Invoice in EUR, USD, etc.
9. **Mathematical Error** - Deliberately incorrect VAT/total
10. **Unusual Layout** - Non-standard invoice format

## Sample Invoice Templates

The HTML files in this directory can be opened in a browser, then:
- Print to PDF for high-quality test
- Take a screenshot and save as image
- Print physically and scan back in for realistic test

## Testing Procedure

For each test invoice:
1. Note the actual values (ground truth)
2. Upload to the tool
3. Compare extracted values to ground truth
4. Note confidence levels
5. Check if validation caught any errors
6. Record results in VERIFICATION_LOG.md
