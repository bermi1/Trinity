# Public website generator

The public site for Trinity Mark Solutions lives in `public/website/` as plain HTML, one folder per page,
so search engines read every word without running JavaScript. It is served at `/website/` by Vercel.

- `data.py`: all site content (projects, services, clients, contact details, open TODOs).
- `build.py`: writes every page, `sitemap.xml` and `robots.txt` into `public/website/`.
- `profile.py`: writes `profile.html`, the print layout for the company profile PDF
  (`public/website/assets/trinity-mark-profile.pdf`), which is printed to A4 with headless Chrome.
  It reads small pre-cropped JPEGs from `pdfimg/`, made from the site photos.

Change content in `data.py`, then run `python3 scripts/website/build.py`.
