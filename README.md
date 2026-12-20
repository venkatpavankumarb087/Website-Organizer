# Website Organizer

**A free bookmark manager and customizable startpage dashboard for your everyday links.**

Keep study, coding, work, and personal websites organized in one clean place. Arrange links into categories, open favorites from the Quick Access bar, and make the dashboard your own with wallpapers, colors, transparency, and fonts.

[Open Website Organizer](https://website-organizer-one.vercel.app/)

## Features

- **Organized categories:** Group websites by topic, then reorder categories and move links with drag and drop.
- **Quick Access:** Pin up to five favorite websites for one-click access.
- **Fast search:** Search saved website names and addresses, or continue your search on Google or Bing.
- **Keyboard shortcuts:** Open Quick Access links, focus search, and expand or collapse categories without reaching for the mouse.
- **Bookmark import and backups:** Import browser bookmark HTML, export and restore JSON backups, or share a dashboard with a `WW-` code.
- **Student starter packs:** Find curated links for BTech CSE and DSA, including LeetCode, Striver A2Z, and NeetCode, plus Web Development, AI tools, and placement preparation.
- **Personalized appearance:** Choose a wallpaper, accent colors, card transparency, and Google Fonts. You can also upload a custom wallpaper.
- **Search and link details:** Add descriptions to links and review their visit history from the Link Details dialog.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Alt` + `1` through `5` | Open the matching Quick Access website |
| `Ctrl` + `F` or `⌘` + `F` | Focus the website search field |
| `Ctrl` + `A` or `⌘` + `A` | Expand or collapse all categories |
| `Escape` | Close an open dialog or clear the current search |

## Run the site locally

Keep the site files together at the repository root:

```text
index.html
style.css
app.js
ui.js
auth.js
favicon.ico
background.jpg
robots.txt
sitemap.xml
```

For a local preview, serve the repository folder with any static file server. For example, with Python:

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

## Deploy

The site is static and can be deployed from the repository root on Vercel or another static hosting service. Preserve the filenames and relative paths so the stylesheet, scripts, favicon, and background image load correctly.

The canonical site URL is `https://website-organizer-one.vercel.app/`. The repository also includes `robots.txt` and `sitemap.xml` for crawler discovery.

## Data and backups

Use **Backup & Share** to export a JSON backup, import a backup or browser bookmarks, and create or load a `WW-` share code. Imports merge with the dashboard’s existing categories.

---

Made for a clearer, more useful new tab.
