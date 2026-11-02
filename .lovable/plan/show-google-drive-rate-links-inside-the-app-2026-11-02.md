# Show Google Drive rate links inside the app

## What changes
- When a rate's link is a Google Drive file (e.g. `drive.google.com/file/d/<id>/view`, `open?id=<id>`, `uc?id=<id>`) or a Google Docs/Sheets file, the viewer opens it directly using Google's own embedded preview (`https://drive.google.com/file/d/<id>/preview`), instead of trying the PDF renderer and showing "not a PDF".
- Drive folder links (`/drive/folders/<id>`) open in Drive's embedded folder view (`embeddedfolderview?id=<id>`), so users can pick the file.
- Header button reads "Open in Google Drive" for these links; the existing zoom +/−/reset stays.
- Uploaded PDFs and plain direct PDF links keep using the current in-app PDF renderer; other links keep the current fallback.
- Rate cards show a small "Google Drive" label instead of the generic link icon.
- When contributing a link, accept and normalize Drive share links (no change to the duplicate check).

## Note for users
The Drive file must be shared as "Anyone with the link can view", otherwise Google shows its sign-in page inside the viewer. A short hint will appear under the viewer.

## Technical details
- Add `driveEmbed(url)` in `src/lib/rates.ts` returning `{ kind: "file" | "folder", embedUrl, id } | null`, with unit tests for each URL shape.
- `DocViewer.tsx`: branch on `driveEmbed` to render an iframe (sandboxed, `allow="autoplay"`), skipping react-pdf.
- `rates.tsx` card icon tweak.
