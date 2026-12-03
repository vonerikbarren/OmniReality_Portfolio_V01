# Data node (OmniData)

A Data node is a small table of data standing in the scene, in the Battle Network and Tron look. It holds columns (numbers or text) and rows, and shows them as **bars** (one per row, cyan low to magenta high), **points** (an x column against a y column) or a **table** sheet. It never fetches anything: data arrives by paste, file or command.

## Make one
Ribbon button "Data" (or the Data tile in the node picker, or `Omni Data create`) puts one where you are aiming, starting with a sample (`sample(demo)` months and sales, `sample(shop)` items and prices) so there is something to look at. `text(name,qty|bread,3|milk,2)` makes one from CSV (the bar `|` starts a new line). `Omni Data create` with nothing else makes an empty label / value table.

## Put your own numbers in
Inspector: paste CSV (first line = column names; commas, semicolons, tabs or bars) and choose **Replace with this** or **Add these rows** (rows join by column name), or pick a file. Numbers are found by looking at the column: if every filled cell is a number it is a number column. Limits: 2000 rows, 24 columns, 200 characters per cell. Export CSV gives it back (text that starts with = + - or @ gets a leading quote so a spreadsheet does not run it as a formula).

## Look at it
`Omni Data set id(x) mode(bars|points|table) x(column|row) y(column) shown(24)`. Bars use y as height and x as the labels; points use x and y as numbers. Up to 64 rows are drawn. A bar chart starts at zero; points fit the range.

## Ask questions
- `Omni Data stats id(x) col(price)` min, max, mean, median, spread, sum (numbers) or how many different and the most common (text).
- `Omni Data query id(x) where(price>2) sort(price desc) limit(5)` signs: = != < <= > >= contains.
- `Omni Data group id(x) by(category) agg(sum) of(stock)` count, sum, mean, min or max per value.
- `Omni Data correlate id(x) a(sales) b(visits)` how two number columns move together. It says "relationship", never "cause".

## Edit
`cell`, `row`, `unrow`, `col`, `uncol`, `rename` (rows count from 0), or edit in the Inspector by pasting.

## Where it came from
`Omni Data source id(x) source(sourceNodeId)` points it at a Source node (a "cites" line joins them); `source()` alone clears it. The source keeps the trust and the address; the table keeps the numbers.

## Place it
`position(x,y,z)`, `on(map) area(a1)`, `in(container) cell(x,y,z)` or where you aim; `Omni Data place` moves it later. It is about 13 by 7 units, so use a container with a large voxel unit or a map area.

## Not yet
Several y columns in one chart, a line chart, live links to Epistemics nodes or the Monitor, click a bar to select the row, and editing a cell in the scene.
