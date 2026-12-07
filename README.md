# Faculty Curriculum Management System (VJCET demo)

A static portal for course materials: Academic Year → Branch → Semester → Subject → Module → Materials.
Built with HTML, CSS and vanilla JavaScript only. All faculty details and materials are **demo data** — replace before publishing.

## Run it
Browsers block JSON loading from `file://`, so **do not double-click index.html**. Serve over HTTP:
- VS Code: install *Live Server*, right-click `index.html` → *Open with Live Server*.
- Or in this folder: `python3 -m http.server 8000`, then open http://localhost:8000.

## Structure
```
index.html subjects.html subject.html archive.html profile.html
css/style.css   js/config.js (faculty details)   js/app.js (logic)
assets/faculty-photo.jpg  assets/college-logo.png
materials/academic-index.json
materials/<year>/<branch>/<semester>/<subject-folder>/{subject.json, materials.json, syllabus/, modules/module-01.., assignments/, lab-materials/, sample-programs/, question-papers/, references/, additional-resources/}
```

## Customise
- **Faculty details, title, colours, current year:** edit `js/config.js`. Empty values (`""`, `[]`) hide optional sections. Set `demoMode: false` to remove the demo banner.
- **Photo / logo:** replace the files in `assets/` keeping the names (or change the paths in config). Use only authentic, authorised images; a placeholder is shown if a file is missing.

## Add content (no code changes needed)
1. **New academic year / branch / semester:** create the folders `materials/2027-2028/ECE/S4/`, then add subjects inside (below). Filters build themselves from `academic-index.json`. Years before `currentYear` appear in the Archive.
2. **New subject:** make a folder (lowercase, hyphens), add `subject.json` and `materials.json`, create the module and category folders, then register it in `materials/academic-index.json`:
```json
{ "id": "2027-2028-ece-s4-signals", "academicYear": "2027-2028", "branch": "ECE", "semester": "S4",
  "subjectName": "Signals", "subjectCode": "DEMO-ECT202", "path": "materials/2027-2028/ECE/S4/signals/" }
```
   `id` must be unique and use only letters, numbers and hyphens.
3. **subject.json:** name, code, year, branch, semester, scheme, description and a `modules` list (`id` like `module-01`, plus `name`). Add a module = add a folder and a list entry. Do not invent official syllabus content.
4. **Add a material:** put the file in the folder, then add an entry to that subject's `materials.json` (paths are relative to the subject folder):
```json
{ "title": "Module 2 Notes", "category": "modules", "module": "module-02", "type": "Lecture Notes",
  "file": "modules/module-02/relational-model.pdf", "description": "Optional text" }
```
   Categories: `syllabus`, `modules`, `presentations`, `assignments`, `lab-materials`, `sample-programs`, `question-papers`, `references`, `additional-resources` (any new name also works). Entries with a `module` appear under that module.
5. **Remove / rename:** delete or rename the file and update (or delete) its `materials.json` entry.

Previews: PDF, images, text, Markdown and source files (shown as plain text, never executed). Other formats (DOCX, PPTX, XLSX, ZIP…) can be downloaded.

## Troubleshooting
- *Blank page / "Serve the site over HTTP":* use Live Server or `python3 -m http.server`.
- *Subject missing:* check `academic-index.json` for valid JSON (commas!) and a unique `id`.
- *Material missing or 404:* the `file` path must match the real file name exactly, relative to the subject folder; no `..` or leading `/`.
- *Changes not visible:* hard-refresh (Ctrl+Shift+R).

## Privacy
Publish only authorised materials. No student data, confidential papers, answer keys or credentials.
