# TechNova management system: phase 2

## Set up
1. Upload TechNova_Sheets_Template.xlsx to Google Drive, open it, then File > Save as Google Sheets.
2. In the new Sheet, fill in products and service prices (cost and price).
3. Extensions > Apps Script: paste apps-script/Code.gs. Set the time zone to Africa/Kampala.
4. Script properties: ACCESS_KEY (the attendant's connection key) and ADMIN_CODE (your secret code, different and hard to guess).
5. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
6. Open index.html, press Connect Sheets, enter the /exec URL and ACCESS_KEY, then Sync.

## Put it online
Upload the folder to Netlify or a GitHub Pages repository. Connect each phone or computer with the URL and key. Remote monitoring needs internet.

## Security
The admin code is checked by Apps Script and is not stored in the code. Attendants receive no cost prices or business records from the server.
Press Exit admin before leaving a shared computer. Five wrong codes block admin access for 10 minutes.
Do not share the Google Sheet itself with the attendant.
