#  Paint App Project

A lightweight, browser-based painting application built with **HTML, CSS, and JavaScript**. This project provides a simple drawing workspace where users can sketch freely, create geometric shapes, choose colors, adjust brush thickness, undo recent actions, and export their artwork as a PNG image.

It demonstrates practical frontend development concepts, including the **HTML Canvas API**, mouse and touch event handling, pixel manipulation, and interactive interface development using vanilla JavaScript.

##  Features

### Drawing Tools
- **Pencil** – Draw freehand lines using the selected color and brush size.
- **Brush** – Create thicker freehand strokes.
- **Eraser** – Erase parts of a drawing by painting over them with white.
- **Fill Tool** – Fill connected areas with the selected color using a flood-fill algorithm.
- **Line Tool** – Draw straight lines between two points.
- **Rectangle Tool** – Create outlined rectangles.
- **Circle / Ellipse Tool** – Draw outlined elliptical shapes.

### Color and Brush Controls
- **20 Preset Colors** – Choose from a built-in color palette.
- **Custom Color Picker** – Select your preferred color.
- **Adjustable Brush Size** – Change drawing size from 1 to 100.
- **Live Color Preview** – See the currently selected color.

### Editing and Export
- **Undo** – Revert the most recent completed drawing action.
- **Clear Canvas** – Reset the drawing area to a white background.
- **Save as PNG** – Download your artwork as `painting.png`.
- **Keyboard Shortcuts** – Quickly undo or save your work.

### Workspace
- 1200 × 700 drawing canvas.
- Separate preview canvas for geometric shapes.
- Mouse and touch drawing support.
- Live pointer-coordinate display.
- Active drawing-tool indicator.

##  Built With

| Technology | Purpose |
|---|---|
| HTML5 | Application structure and canvas elements |
| CSS3 | Layout, styling, toolbar, and workspace |
| JavaScript | Drawing functionality and interactions |
| HTML Canvas API | Rendering and pixel manipulation |
| Font Awesome 7.0.1 | Toolbar icons |

##  Project Structure

```text
Paint-App-Project/
│
├── Html/
│   └── Paint App.html
│
├── Javascript/
│   └── Paint App.Js
│
├── Style/
│   └── Paint App.css
│
└── .gitignore
```

##  Getting Started

### Prerequisites

- A modern web browser.
- Visual Studio Code or another code editor.
- Live Server extension for VS Code (recommended).

### 1. Clone the repository

```bash
git clone https://github.com/clrkrio-dev/Paint-App-Project.git
```

### 2. Open the project

```bash
cd Paint-App-Project
```

Open the project folder in Visual Studio Code.

### 3. Run the application

1. Install the Live Server extension in VS Code.
2. Open the repository folder.
3. Locate `Html/Paint App.html`.
4. Right-click the file.
5. Select **Open with Live Server**.

The application should open in your default browser.

> Run the project from the repository root using a local server because the HTML file references the CSS and JavaScript through root-relative paths.

##  How to Use

1. Open the application in your browser.
2. Select a drawing tool from the toolbar.
3. Choose a preset color or use the custom color picker.
4. Adjust the brush size using the Size slider.
5. Draw on the canvas using your mouse or a supported touch screen.
6. Use Undo to revert your latest completed action.
7. Select Clear to reset the canvas.
8. Select Save PNG to download your artwork.

### Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + Z` | Undo |
| `Cmd + Z` | Undo on macOS |
| `Ctrl + S` | Save as PNG |
| `Cmd + S` | Save as PNG on macOS |

##  Technical Implementation

- The main drawing surface uses a 1200 × 700 HTML canvas.
- A second transparent canvas previews geometric shapes before they are placed.
- Drawing coordinates are adjusted to match the canvas's internal resolution.
- Drawing history uses canvas image snapshots, with a maximum of approximately 30 snapshots.
- The Fill tool uses a stack-based flood-fill algorithm to recolor connected pixels.
- The Eraser tool paints with white rather than creating transparent pixels.
- PNG export is generated from the main canvas, excluding the toolbar and status bar.

##  Learning Objectives

This project provides hands-on experience with:

- Building interactive frontend applications.
- Using the Canvas 2D rendering context.
- Handling mouse and touch events.
- Managing application state with JavaScript.
- Implementing basic drawing algorithms.
- Manipulating image pixel data.
- Creating an undo history.
- Exporting browser-generated content as an image.

## Future Improvements

Potential enhancements for future versions include:

- Redo functionality.
- Filled shapes.
- Additional shape tools.
- Transparent erasing.
- Canvas resizing and zoom controls.
- Custom canvas backgrounds.
- Improved undo history management.
- Save and load drawing projects.
- Improved mobile responsiveness.

## Author

**John Clarke Ballega**  
Aspiring Machine Learning Engineer & Full-Stack Developer

- GitHub: [@clrkrio-dev](https://github.com/clrkrio-dev)
- Portfolio: [clrkrio-dev.github.io/portfolio](https://clrkrio-dev.github.io/portfolio/)

## License

No license file is currently included in this repository. Unless a license is added, the project remains subject to default copyright rules.

---

If you find this project interesting, feel free to explore the source code and follow my development journey. ⭐
