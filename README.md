# Geometry Editor

A computational-geometry editor for competitive programming: paste a test case
(points, segments, polygons, circles), see it on the plane, run an algorithm on
it, drag things around, and copy it back out in the format your solution reads.

Made with React, TypeScript, Tailwind CSS, and HTML Canvas, by
[hungg261](https://github.com/hungg261). It is the sister project of
[graph-editor](https://github.com/hungg261/graph-editor) (hungg261's
personal fork of anAcc22's
[another_graph_editor](https://github.com/anAcc22/another_graph_editor)),
and follows the look and stack of anAcc22's editor.

<p align="center">
    <img src="screenshots/main.png?" />
</p>

<p align="center">
<em>Multiple Tabs, Coloured Shapes, Labels &amp; Stats</em>
</p>

## Features at a Glance

| Area | What you get |
| --- | --- |
| **Input** | One shape per line: points, segments, lines, rays, circles, polygons, or `n` followed by `n` points; errors are named by line |
| **Canvas** | Grid and axes, zoom at the cursor, pan, **Fit**, drag any vertex (the text updates), snap to integers |
| **Layout** | The same three-column layout as graph-editor: input on the left, the canvas in the middle, **Modes / Algos / Appearance** on the right, **Import / Export / Download** under the canvas, **Share**, **Shortcuts** and **Credits** in the bottom-left corner |
| **Algorithms** | 24 algorithms in seven groups, with search; an algorithm that would show nothing is struck through and says why |
| **Build…** | Makes a new case out of the current tab (hull, triangles, Minkowski sum, overlap, centroid, enclosing circle, rectangle, translate, rotate, scale, reflect) |
| **Drawings** | **Pen**, **Eraser** and **Text** notes on the plane, in the image and in a share link |
| **Colours** | `@red` … at the end of a line, and a **Paint** tool to click shapes into a colour |
| **Tabs** | Several test cases (tabs), all drawn on the same plane; algorithms, drag and the text box work on the active tab |
| **Shortcuts** | Keys for the tools, **Fit**, the tabs, Undo / Redo and the Algos search; the list is under **Shortcuts** (`Ctrl+/`) |
| **Stats** | One line of facts per tab: counts, extents, integers or decimals, repeated points, errors |
| **Smart paste** | A pasted contest case in another format is offered as a rewrite (`Enter` to accept) |
| **Undo** | **Undo** / **Redo** for typing, examples, imports, tab changes, drawings and whole drags |
| **Share / Export** | Share links and codes, **Import**, export as contest input, PNG / SVG download |
| **Look** | Light / dark theme, point radius, line width, font size |

## Input

The box on the left is the **only** source of truth: the picture is always read
from it, and dragging a vertex rewrites just that vertex's two numbers (your
comments, labels and spacing stay as typed). Numbers may be integers or
decimals (`-1.5`, `+2`, `.5`, `1e3`). Blank lines and lines starting with `#`
are ignored.

| Line | Shape |
| --- | --- |
| `x y` | A point |
| `x1 y1 x2 y2` | A segment |
| `n`, then `n` lines `x y` | `n` points (the usual contest layout) |
| `P x y [label]` | A point with an optional label |
| `S x1 y1 x2 y2 [label]` | A segment |
| `L x1 y1 x2 y2 [label]` | A line through two different points, drawn without end |
| `R x1 y1 x2 y2 [label]` | A ray from the first point through the second |
| `C cx cy r [label]` | A circle (`r` must be greater than 0) |
| `G x1 y1 x2 y2 … xk yk` | A polygon with `k ≥ 3` vertices on one line |
| `G n`, then `n` lines `x y` | A polygon with one vertex per line (`n ≥ 3`) |

**Colours.** Any line can end with `@` and one of twelve colour names: `red orange yellow lime green teal cyan blue
purple pink brown gray` (for example `S 0 0 4 4 @red`, `P 2 3 A @blue`, `1 2 @green`, `G 0 0 4 0 0 4 @pink`).
On the header of an `n` or `G n` block it colours the whole block; a point line inside an `n` block can have its own.
The colour is part of the text, so it survives dragging, Undo, **Share** and the image, and it is not written by
**Export** (that output stays plain numbers). On a line of numbers an unknown `@word` is reported as an unknown
colour; on a line with a keyword it stays part of the label. A label that ends in a real colour name
(`P 1 1 sky @blue`) is now read as that colour.

The keyword letter is not case sensitive. A bad line is reported as
**Line N: …** under the box and the box turns red; the other lines are still
drawn. Click an error to select that line in the box. If an `n` / `G n` block has a bad or missing line, the error is put on
the header line and the block stops at the bad line.

**Clear** under the box empties it (**Undo** brings it back). Under the box you also see how many shapes were read, or the errors. **Init** at the top of the left column and **Build…** / **Random** beside **Clear** start a case for you (below).

## Init and Random

**Init** opens a dialog with ten small samples, each with a picture drawn by the same code as the canvas
(it follows the theme) and a note on which algorithms it suits. Click one to load it.

<p align="center">
    <img src="screenshots/init.png?" />
</p>

<p align="center">
<em>Built-in Sample Presets in Init</em>
</p>

**Random** sits under the input box, next to **Clear**, as a button with a gear (⚙) attached. The gear opens the
settings; **Random** itself makes a new case at once with the saved settings, with no dialog (until the settings
exist, or when they cannot be used, it opens the settings instead and says why). Every press gives a different
case. The settings, including where the result goes, are remembered in the browser.

| Kind | Makes |
| --- | --- |
| **Points** | Random points in the box; **All points different** can be turned off |
| **Convex polygon** | A convex polygon with exactly this many corners (it says so if the box is too small for that many) |
| **Simple polygon** | A polygon whose edges never cross |
| **Segments** | Random segments; **No two segments meet** places them without crossings |
| **Circles** | Random circles with a radius range |
| **Collinear points** | Different whole-number points on one line |
| **Grid** | Points on a regular lattice |
| **Clusters** | Points in 3 tight groups |
| **Many duplicates** | Points of which about two thirds repeat |

The box is **Min x / Max x / Min y / Max y**, **Decimals** (0 to 6) gives whole numbers or decimals, and
**Layout** chooses between a count line first (`n`, or `G n` for a polygon) and one shape per line. Both
the dialogs and the quick **Random** press can put the result into **This tab** or **A new tab**, always as one **Undo** step. A wrong value is
named under the fields and disables **Generate**; coordinates above 4.7·10⁷ get a warning (exact arithmetic
stops being guaranteed), and above 10⁹ they are refused. Limits: 10000 points, 2000 segments, circles or
polygon corners (1000 for a convex polygon).

<p align="center">
    <img src="screenshots/randomizer.png?" />
</p>

<p align="center">
<em>Random Geometry Generator Configuration</em>
</p>

## Build from…

**Build…** (beside **Clear**) opens **Build from…**: a new case made out of the current tab. Pick a
transformation under **Make**, fill in its numbers if it has any, and look at the preview and the notes. Then
**Open in new tab** puts the result into a new tab (this one stays as it is), or **Replace this tab** puts it in
place of the text (**Undo** brings the old text back). The result stands alone: it holds only what the
transformation made, except for the moves, which carry every shape.

| Make | Result |
| --- | --- |
| **Convex hull → polygon** | One polygon through the hull of every vertex in the tab |
| **Triangulation → triangles** | The first polygon (simple, up to 500 vertices) as `n − 2` triangles |
| **Minkowski sum → polygon** | The sum of the first two polygons, which must be convex |
| **Overlap of two polygons → polygon** | The common part of the first two convex polygons (needs an area) |
| **Centroid → point** | The centre of mass of the first polygon |
| **Smallest enclosing circle → circle** | The circle around every vertex |
| **Minimum-area rectangle → polygon** | The smallest enclosing rectangle of every vertex |
| **Delaunay triangulation → segments** | Every Delaunay edge of the points, one segment each |
| **Voronoi diagram → segments** | Every Voronoi edge of the points, one segment each (edges that go on for ever are cut at a frame) |
| **Translate** | Every shape moved by **dx**, **dy** |
| **Rotate about the origin** | Every shape turned counter-clockwise by **Degrees**; multiples of 90 stay exact |
| **Scale from the origin** | Every coordinate and radius times **Factor** (not 0; a negative factor also turns the picture over) |
| **Reflect over the x axis / the y axis / y = x / y = −x** | Every shape mirrored |

Labels of points, segments, lines, rays and circles are kept by the moves. The text is written again in keyword
form, so comments and blank lines are not carried over. A tab with errors, or an empty one, cannot be used (the
reason is shown), and a result of more than 10000 shapes is refused.

<p align="center">
    <img src="screenshots/buildFrom.png?" />
</p>

<p align="center">
<em>Delaunay Triangulation Preview in Build from…</em>
</p>

## Tabs

The pills above the input box are test cases (`#1`, `#2` …); **+** (**Add tab**) adds an
empty one after the active one. Each tab has its own text, and **all tabs are drawn on the
same plane** (the coordinates mean something, so nothing is moved aside):

- The **active** tab is drawn as usual and is the only one you can drag; the algorithms
  also run on it only.
- Every other tab is drawn faded in its own colour (the dot on its pill), without labels.
  Clicking a vertex of a faded tab only **switches to that tab**; it never drags it.
- Hover a pill (the active one always shows them) for **Duplicate**, **Delete** and, on a
  tab that is not active, the eye (**Hide tab** / **Show tab**), which leaves it out of the
  picture, **Fit** and the image. The last tab cannot be deleted. At most 50 tabs.
- **Fit** frames every tab that is shown.

Adding, duplicating and deleting a tab are **Undo** steps; switching tab is not, and
**Undo** takes you back to the tab that was changed. **Share** carries every tab, and
**Export** can write all tabs with the number of tests `t` first (see below).

## Stats

The **Stats** card under the input box has one line per tab; click a line to open that tab, click the title to
fold the card (the choice is remembered):

`#2 · 10 pts · 3 seg · 1 poly · 1 circ · x∈[-5, 8] y∈[0, 9] · int · 2 dup · 1 err`

Counts of points (`pts`), segments (`seg`), lines, rays, polygons (`poly`) and circles (`circ`); the box the shapes
span (circles by their radius); `int` when every number is an integer, `dec` when not; `dup` is the number of points
that repeat an earlier one; `err` the number of lines with an error. When a coordinate is larger than 4.7e7 the tab
says so: products of such numbers may lose exactness.

## Smart paste

When you paste into an **empty** input box (or with everything selected) and the text looks like another format,
a line appears under the box: *Looks like …. Press Enter to convert, any other key to keep it.* **Enter** converts
(one **Undo** step, no new line is typed); any other key, a click elsewhere, or 15 seconds keeps the text as pasted.
It only offers something when every count in the text fits:

| Pasted | Offered |
| --- | --- |
| `t`, then `t` test cases of `n` and `n` lines `x y` (2 to 50) | The first goes into this tab, each other one into a new tab |
| `n` points that form a simple polygon (not all on one line) | `G n` on the first line |
| A polygon as above, then `q` and `q` query points | `G n` for the polygon, the queries stay points |
| `n`, then `n` lines `x y r` with `r > 0` | One `C x y r` line each |
| `n m`, then `n` lines `x y` and `m` lines `x1 y1 x2 y2` | `n`, the points, the segments |
| Numbers in brackets or with commas: `(1, 2)`, `[1,2]` | Brackets, commas and semicolons become spaces (also done before the other rules) |

## Shortcuts

Letters work when the cursor is not in a text box and no dialog is open. **Shortcuts** in the bottom-left corner
(or `Ctrl+/`) lists them:

| Keys | What it does |
| --- | --- |
| `V` `B` `P` `E` `T` | **Move**, **Paint**, **Pen**, **Eraser**, **Text** |
| `Alt+1` … `Alt+5` | The same five tools, also while typing |
| `Esc` | Clears the picked items (below), otherwise back to **Move** |
| **Shift**+click | **Move** tool: pick a point or a shape and see facts about it (below) |
| `F` | **Fit** |
| `+` `-` | Zoom in / out (also the **+** / **−** buttons beside **Fit**) |
| `[` and `]` | Previous / next tab (wraps around) |
| `Ctrl+Z`, `Ctrl+Y` or `Ctrl+Shift+Z` | **Undo**, **Redo** (`⌘` on a Mac) |
| `Ctrl+K` | Search the algorithms |
| `Ctrl+/` | The list of shortcuts |

## Canvas

The buttons beside **Fit** pick the tool: **Move**, **Paint**, **Pen**, **Eraser** and **Text**. **Move** is the normal one (below). With **Paint** a row of colours
appears under the toolbar (the twelve names and **none**); click a shape to give it the chosen colour (a polygon
or circle is hit on its outline or inside), **Alt**-click, or the **none** swatch, takes the colour away. Each click
rewrites the `@colour` at the end of that shape's line and is one **Undo** step. A point inside an `n` block is
coloured on its own line, a polygon from a `G n` block on its header.

**Drawings.** **Pen**, **Eraser** and **Text** make notes on top of the plane. They are kept in world coordinates
(they stay on the same spot when you zoom or move), they are not part of the input text and no algorithm sees
them, and there is one layer for all tabs.

| Tool | What it does |
| --- | --- |
| **Pen** | Drag to draw freehand. Under the toolbar: the twelve colours, **Pen width** (1 to 24 px) and **Pen opacity** (10 to 100 %). The stroke is simplified when you let go; a click leaves a dot. One stroke is one **Undo** step |
| **Eraser** | Drag over strokes and notes to delete them; everything passed over goes in one **Undo** step. **Eraser size** sets the reach |
| **Text** | Click on the plane to write a note: **Enter** finishes, **Shift+Enter** starts a new line, **Esc** cancels, and clicking elsewhere finishes too. Click a note to edit it; emptying it deletes it. Colours, **Text size** (8 to 64 px) and **Bold** are under the toolbar |
| **Clear drawings · N** | Under the toolbar for Pen, Eraser and Text: removes every stroke and note (**Undo** brings them back) |

Notes are real text in the **SVG** and strokes are real polylines with their opacity; PNG draws the same picture.
A drawing is saved in a **Share** link when you tick **Drawings**; at most 500 strokes, 50 000 points in all and
200 notes of 5000 characters.

<p align="center">
    <img src="screenshots/drawings.png?" />
</p>

<p align="center">
<em>Paint Colours, Freehand Pen Strokes &amp; Text Notes</em>
</p>

| Action | What it does |
| --- | --- |
| Mouse wheel | Zoom around the cursor |
| Drag empty space | Pan |
| Drag a vertex | Moves it: a point, an end of a segment / line / ray, a polygon corner or a circle's centre. It is one **Undo** step. An end of a line / ray cannot be dropped on its other end |
| **Alt** while dragging | Drag freely instead of snapping |
| **Fit** (the first button above the canvas) | Show the whole drawing (it also fits once when the first shape appears; opening another tab keeps your view) |
| **Shift**+click | Picks a vertex or a shape and shows facts about it (**Picking**, below) |
| Hover a vertex | Shows its coordinates (a label that would pass the right edge is drawn to the left of its point) |

The y axis points **up**, as in a maths book (not down as on a screen).

### Picking

With the **Move** tool, **Shift**+click a vertex to pick it as a point, or a shape's body to pick the whole shape;
click a picked item again to let go. A card in the corner of the canvas tells what the picks say (**Copy** copies
it, **✕** or `Esc` clears the picks). The picks are numbered on the plane, are never part of the input text and
are not in a saved image; adding or removing a shape clears them. Whole-number input is exact.

| Picked | The card tells |
| --- | --- |
| 1 point | Its coordinates |
| 2 points | The line through them (faint on the plane) as `y = ax + b` and `ax + by = c`, `Δ`, `d`, `d²`, direction, midpoint, the perpendicular bisector, lattice points on the segment |
| 3 points | `CCW` / `CW` / `collinear`, the angle ∠ABC at the second pick (with dot and cross), the triangle's `2S`, the circumcircle, and a faint curve through them (a line or a parabola) |
| 4 points | The polygon in pick order: `2S` or `S`, orientation, convex, simple; a faint cubic through them |
| 5 or more points | The same polygon facts, and whether they all lie on one line or one circle (no curve: it would only wiggle) |
| 1 line / ray / segment | Its equations, direction and, for a segment, its length |
| 1 circle / polygon | The circle's equation, area and circumference; the polygon's `2S`, perimeter, orientation, convex, simple |
| 2 lines / rays / segments | The angle between them, and whether they meet (at an exact point), are parallel, on one line or overlap |
| a point and a line / ray / segment | Which side it is on, its distance, the closest point |
| a point and a circle / polygon | In, on or out, and the distance |
| a line / ray / segment and a circle | The intersection points, or tangent |
| 2 circles | How they sit and where they meet |

Any other mix says what it can pick. At most 200 items can be picked.

<p align="center">
    <img src="screenshots/picking.png?" />
</p>

<p align="center">
<em>Shift+Click Picking: Orientation, Angle, Circumcircle &amp; Quadratic Curve</em>
</p>

### Modes

| Mode | What it does |
| --- | --- |
| Snap to integers | A dragged vertex lands on whole coordinates |
| Grid | Grid lines; the step follows the zoom (1, 2 or 5 times a power of ten) |
| Axes and numbers | The two axes and the numbers on them |
| Point coordinates | Print `(x, y)` next to every point |
| Labels | Show the labels typed after `P`, `S`, `L`, `R` and `C` |

### Appearance

**Theme** (Light | Dark), **Point Radius**, **Line Width** and **Font Size**.
Settings are saved in `localStorage`.

## Algorithms

Open the **Algos** tab (or press `Ctrl+K`, which opens it and puts the cursor in
the search box). The search box filters by name and keywords (`hull`,
`shoelace`, `nearest` …). Every title has an **(i)** that explains the output
when you hover or focus it. Each algorithm is a **Hide | Show** switch, and its
result is written at the right of the title (for example `h=5`) and explained
under the switch.

The algorithms sit in collapsible groups. Click a group's heading to fold it;
the badge (**1 on**) counts the algorithms in it that are on *and* usable. The
folded state is remembered in the browser.

A quiet row under the search box only offers what applies right now:

| Control | What it does |
| --- | --- |
| **On only · N** | Shows only the algorithms that are on (it combines with the search box, and every group is opened while it is active). It also lists a struck-through algorithm that is still on, so you can switch it off. It lets go by itself when nothing is on any more |
| **Turn all off** | Switches every algorithm off |
| **Restore N** | Appears after *Turn all off* and turns exactly those algorithms back on. It never switches anything off. Turning any algorithm on by hand makes it forget |
| **Expand all** / **Collapse all** | Opens or folds every group at once; the ▾ / ▸ button beside the search box, labelled whichever applies |

While you search, or while **On only** is active, a group that has a match is
shown open (without changing its remembered state).

| Group | Algorithm | Reads | Shows |
| --- | --- | --- | --- |
| Hulls & polygons | Convex hull | points | The hull, counter-clockwise, in purple; title `h=k`; vertices, perimeter and area (`2S`) below. Duplicates are ignored; points on one line give a segment. **Keep collinear points** keeps the points that lie on a hull edge |
| | Polygon area | polygons | `2S=…` (twice the area, an exact integer) for whole-number coordinates, otherwise `S=…`; CCW / CW; polygons whose edges cross are marked and give the signed sum |
| | Point in polygon | the first polygon, points | Every point labelled `in`, `on` or `out`; title `in=a on=b out=c` |
| Pairs & intersections | Closest pair | points | The nearest two points joined (divide and conquer, O(n log n)); title `d=…`, and `d²` for whole numbers |
| | Segment intersections | segments | Crossing and touching points ringed in red, collinear overlaps drawn in red; title `k=` is the number of pairs that meet, and the lines list them as `line 1 × line 3` |
| Polygon checks | Is it convex? | polygons | Each polygon green (convex) or red; title `convex` / `not convex` (or `a/b convex`), with the reason below. **Allow collinear vertices** accepts a vertex on the line of its neighbours. A pentagram is not convex |
| | Is it simple? | polygons | Each polygon green (simple) or red; for a polygon that is not simple the first two edges that meet are drawn in red |
| | Centroid | polygons | The centre of mass of each polygon (not the vertex average), ringed and labelled; whole-number input also shows the exact fraction. Area 0 gives `undefined` |
| | Triangulation | the first polygon | Ear clipping: the `n-3` diagonals dashed; title `k triangles`. Needs a simple polygon of at most 500 vertices; collinear vertices are skipped |
| | Lattice points (Pick) | the first polygon | `I=… B=…` (points inside / on the boundary) from Pick's theorem, plus `2S`; the points are dotted when the bounding box is small. Needs whole-number vertices and a simple polygon |
| | Minkowski sum | the first two polygons | The sum of two convex polygons, filled, counter-clockwise; title `k vertices`, with its area |
| Rotating calipers | Diameter (farthest pair) | points | The two points that are farthest apart, joined in red; title `d=…`, and the exact `d²` for whole numbers. Found on the convex hull in O(n log n) |
| | Width | points | The narrowest strip with all points inside: the hull edge it lies on, and the dashed segment that is the width; title `w=…`, with `w²` as an exact fraction for whole numbers. Points on one line give 0 |
| | Minimum-area rectangle | points | The smallest enclosing rectangle (it may be turned), one side on a hull edge; title `S=…`. Points on one line give a flat rectangle with area 0 |
| Circles | Smallest enclosing circle | points | The smallest circle with every point inside or on it (Welzl, shuffled the same way every time so it never changes between draws), its centre ringed and the points that hold it up in green; title `r=…` |
| | Circle & line intersections | circles, lines / rays / segments | Every point where a circle meets a line, a ray or a segment (only where the ray or segment really is): crossings ringed red, tangent touches green; title `k pts`. Whole numbers are decided exactly |
| | Circle & circle intersections | circles | Every pair classified as apart / touch outside / cross / touch inside / inside / the same; crossing points red, touching points green; title `k pts`. Limited to 300 circles |
| | Tangents from points | the first circle, points | The tangent segments from each point to the first circle (2 from outside, 1 from the circle, none from inside) |
| | Common tangents | the first two circles | Up to 4 common tangents drawn between their touching points: 4 apart, 3 touching outside, 2 crossing, 1 touching inside, 0 nested; title `k tangents` |
| Half-planes & clipping | Half-plane intersection | lines (`L`) | The region on the **left** of every `L a b` (going from `a` to `b`), filled green; title `k=…` with its vertices and area. A region with no end is drawn up to a frame and called `unbounded`; one that is a point or a segment is told from an empty one (up to about 60 lines). Decided with exact integers for whole numbers |
| | Cut polygon by a line | the first polygon (convex), the first line | The left part in green and the right part in grey, with both areas; title `left \| right` |
| | Convex polygon intersection | the first two polygons (convex) | The overlap, filled green; title `k vertices`, or `point` / `segment` / `empty` |
| Delaunay & Voronoi | Delaunay triangulation | points | Every edge of the triangulation in purple (no point lies inside the circle of any triangle); title `T=k`, with the edge count and the points on the hull. Built by adding points in order and flipping edges, exact for whole numbers, so points on one circle are fine. Points on one line make no triangles. Limited to 2000 points |
| | Voronoi diagram | points | Every border between the cells in green, the vertices (circumcentres of the triangles) dotted; edges that go on for ever are dashed and cut at a frame; title `k cells`. Limited to 2000 points |

**Plain points work as a polygon.** *Polygon area* and the whole *Polygon checks*
group (except *Minkowski sum*) use the polygons of the input, and when there is
none they read the points, in the order written, as one polygon (3 or more
points), saying so in the result lines. Point in polygon and Minkowski sum
need real polygons.

**Copy.** A shown algorithm result has a **Copy** link under its lines; it copies the short result and the lines as text.

**Result buttons.** Some algorithms offer buttons under their result that rewrite
the input (one **Undo** step each):

| Algorithm | Button | Does |
| --- | --- | --- |
| Convex hull | **Keep only hull points** | Replaces the points by the hull points, counter-clockwise |
| | **Hull as polygon** | Replaces the points by one polygon (`G`) through the hull |
| Polygon area | **Make counter-clockwise** | Reverses every clockwise polygon (or the point list) |
| Is it convex? | **Make it convex** | Keeps only the vertices on the hull |
| Is it simple? | **Reorder by angle** | Sorts the vertices by angle around their average, which gives a simple polygon |
| Triangulation | **Replace with triangles** | Replaces the first polygon by its triangles |

The input is written again in keyword form (`P`, `S`, `G` …), so comments and
blank lines are lost, and **Undo** brings them back. The buttons are disabled
while the input has errors, and an algorithm that is struck through shows none.

Only **point** shapes count as points and only **segment** shapes (`S` or four
numbers) count as segments; lines and rays are drawn but not used.

| Struck through when | Algorithms |
| --- | --- |
| No points | Convex hull |
| No polygon and fewer than 3 points | Polygon area |
| No polygon or no points | Point in polygon |
| Fewer than 2 points | Closest pair |
| Fewer than 2 segments | Segment intersections |
| No polygon and fewer than 3 points | Is it convex?, Is it simple?, Centroid |
| No polygon and fewer than 3 points, or the first one has more than 500 vertices or is not simple | Triangulation |
| No polygon and fewer than 3 points, or the first one has decimals or is not simple | Lattice points (Pick) |
| Fewer than 2 polygons, or the first two are not convex | Minkowski sum |
| Fewer than 2 points | Diameter, Width, Minimum-area rectangle |
| No points | Smallest enclosing circle |
| No circle, or no line / ray / segment | Circle & line intersections |
| Fewer than 2 circles | Circle & circle intersections, Common tangents |
| No circle, or no points | Tangents from points |
| No line (`L`) | Half-plane intersection |
| No polygon, no line, or the first polygon is not convex | Cut polygon by a line |
| Fewer than 2 polygons, or the first two are not convex | Convex polygon intersection |
| Fewer than 3 points | Delaunay triangulation |
| Fewer than 2 points | Voronoi diagram |

An algorithm that is already on stays on (struck through) and can be switched
off; it wakes up again when the input fits. Segment intersections tries every
pair and stops at 2000 segments (`too many`).

**Precision.** With whole-number coordinates every decision (turns, on / in /
out, crossings) uses exact integer arithmetic, so there is no rounding error
as long as coordinate differences stay below about 9·10⁷. Decimals are compared
with a tolerance of 10⁻⁹.

<p align="center">
    <img src="screenshots/voronoi.png?" />
</p>

<p align="center">
<em>Delaunay Triangulation &amp; Voronoi Diagram</em>
</p>

<p align="center">
    <img src="screenshots/algos.png?" />
</p>

<p align="center">
<em>Convex Hull, Diameter &amp; Smallest Enclosing Circle (Dark Mode)</em>
</p>

## Undo and Redo

The **Undo** and **Redo** buttons at the top right of the canvas, or `Ctrl+Z` and `Ctrl+Y` (`Ctrl+Shift+Z`; `⌘` on a
Mac). Typing is grouped: a pause of about half a second ends a step. Loading an
example, importing, adding / duplicating / deleting a tab, or opening a link is one step, and a drag from pick-up to
drop is one step. Inside a dialog the text box keeps its own undo.

## Share, Import, Export and Image

### Share

**Share** (bottom-left corner) opens a dialog with a **Link** and a code. The link always holds the
input text (every tab, when there are several); tick what else to carry:

| Option | What the link carries |
| --- | --- |
| **View** | The zoom and the part of the plane you are looking at |
| **Algorithms** | Which algorithms are on, and their options |
| **Settings** | Theme, sizes, grid and the other settings. They are used for the visit only and saved only if you change something |
| **Drawings** | The pen strokes and text notes (the link grows with them, the character count is shown) |

**Copy link**, **Copy code** and **Download file** (readable JSON) are there,
with a character count. Everything lives in the URL hash
(`#z=` + base64url of the deflate-compressed JSON, or `#g=` + plain base64url
where the browser cannot compress), so nothing is uploaded. Opening a link, or
pasting one into the address bar of an open page, loads it as one **Undo**
step. A link from someone else is checked field by field and its decompressed
size is capped.

### Import

**Import** (under the canvas) takes a pasted link or code, or a downloaded file (**Choose
file…**), and replaces the current input.

### Export

**Export** (under the canvas) opens **Export Input**, which writes the shapes as input for a solution or a stress test:

| Format | Output |
| --- | --- |
| **Points** | `n`, then `x y` per point |
| **Segments** | `m`, then `x1 y1 x2 y2` per segment |
| **Polygons** | `p`, then for each polygon its `k` and `k` lines `x y` |

Only shapes of the chosen kind are written (the number beside each name says
how many there are). **Decimals** (0 to 9) rounds and drops trailing zeros.
**Download file** or **Copy**. **Copy share code** copies a code that **Import** takes back (it holds every tab, as
the **Share** code does without any of its extra parts).

With more than one tab, **All N tabs (t first)** writes the number of tests `t` on the first line and
then each tab in the chosen format, one after the other; **This tab** writes only the active one.

<p align="center">
    <img src="screenshots/export.png?" />
</p>

<p align="center">
<em>Export Input &amp; Share Code</em>
</p>

### Image

**Download PNG** and **SVG** (under the canvas) open **Download Image**, which saves the picture as **PNG** (twice the size on screen) or
**SVG** (text stays real text); the two chips at the top switch between them. Tick **Frame the whole drawing** to frame
everything instead of the current view, and **Transparent background** to
leave the background out. The other tabs that are shown are faded in, and the drawings are on top, as on screen;
untick **Include drawings** (it appears when there are any) to save only the shapes. A preview of the picture is shown in the dialog and follows these options.

## Development

```bash
npm install
npm run dev      # local dev server
npm test         # Vitest (unit, property and component tests)
npm run build    # type-check and build into dist/
npm run lint
```

The app is a static Vite build (`base: "/"`); `vercel.json` is included, and
any static host serving `dist/` will do.

| Folder | What is in it |
| --- | --- |
| `src/input/` | `parseInput` (text → scene), `serializeInput` (rewrite a vertex), `exportInput`, `buildFrom` (the Build… transformations) |
| `src/geometry/` | Vector maths with exact orientation tests, shape helpers |
| `src/algorithms/` | The algorithms, `algoRegistry.ts` (data for the panel) and `algoInfo.ts` (help text) |
| `src/canvas/` | Viewport maths, hit testing, and rendering: `renderScene` draws through a `Renderer`, with one back end for the canvas / PNG and one for SVG, so they cannot drift apart |
| `src/random/` | The generator for the Random dialog and its saved configuration |
| `src/state/` | Undo history, the workspace (tabs, drawings) and its undo document, colours, settings, share links |
| `src/components/` | Panels and dialogs |

## Credits

- [hungg261](https://github.com/hungg261): author of Geometry Editor
- [graph-editor](https://github.com/hungg261/graph-editor), hungg261's personal fork of the original
  [another_graph_editor](https://github.com/anAcc22/another_graph_editor) by anAcc22. All credit for the
  original editor, whose look and stack this project follows, goes to anAcc22
- [CS Academy's Graph Editor](https://csacademy.com/app/graph_editor/)
