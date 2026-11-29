# Practice

[src/practice.html](../src/practice.html) is a page of its own beside the
sandbox: tree and array algorithms to practise, one function at a time,
in JavaScript or PHP, and a practicum of MongoDB writes in its shell's
JavaScript. It runs code the way the sandbox does: JavaScript in a
Worker, PHP in php-wasm, through the sandbox's own runner.

The sandbox's top bar has a **Practice** button that opens it, and its own
top bar a **Sandbox** button back, both in the same tab.

## The topics

The page opens on every topic, a card for each group in a colour of its
own, its topics with their solved marks and levels (green dots easy,
amber medium, red hard). Beside the title, **Continue** opens the topic
last opened, or **Start with** the first one on a first visit. Typing
anywhere outside a field goes to the search; Enter opens the first topic
it matches. The address says what is open, `practice.html#<topic>` or
`#history`, so a reload keeps it and the browser's Back goes to the
topics.

## A topic

A topic is two panels: the editor on the left, three tabs on the right,
and a bar between them that drags to change their widths. The arrow keys
move it too, a double click puts it back in the middle, and each browser
keeps its own. Neither panel gets narrower than 300 px; under 1100 px the
panels stack, the editor on top, with no bar. **Topics** above them goes
back to every topic. **Task** states the task and its input, draws the
input's tree under it, and gives hints one at a time. A task about the
columns of a tree, Bottom view by column, draws its example on them
instead, right under the task's first line: a band for each column, its
number on top and the depth of each row beside it, the deepest node of
each column in green with an arrow from below to its value; the
Explanation draws it again over the example it traces, and Tests draws
each test's tree, and your input's, the same way, the walk of your code
on it too. Morris inorder traversal draws its trees for their inorder the
same way, with no bands: each node a step right of the one before it, so
the nodes read from left to right give the inorder, the result in green
in a row under the tree, and the threads
the walk sets for a while dashed in orange, from the last node of each
left subtree up to the node above it. Preorder, inorder, postorder and
reverse inorder draw theirs the same way, each node numbered as the
traversal takes it, the result in green under the tree. Level order,
zigzag and the left and right views draw a band for each level: level
order and zigzag number the nodes as they are read, an arrow beside each
band for its way; a view lights the first or last node of each level,
seen from its side. Top view by column draws its trees on columns too,
the shallowest node of each column marked from above, and Vertical order
traversal lists each column's nodes under it; Diagonal order traversal
sets each right child one step down and right of its parent, so that each
diagonal is a slanted band of a colour of its own, its values in a row
under the tree.
Invert a binary tree and the AVL rotations draw the tree before and after
the change, side by side, each node in the same colour on both sides: the
root, the pivot that rises and the subtree that changes parent. The
checks draw what they check: Check height balance each node's height and
the nodes off balance in red, Check mirror symmetry the mirror line and
each pair joined across it, Validate a search tree the range each value
must fall in, Find the diameter the longest path in green; Traverse the
outer boundary numbers the boundary in its order. **Tests** previews
one test: the examples, the first three tests, then the others, each a
numbered chip in the colour of its result; the one picked shows the value
expected beside the one returned, then the tree it starts from.
**Explanation** says how the algorithm works and traces it on the example,
with its cost, the usual mistakes and links to read more where the topic
has them, and holds an example implementation in JavaScript, and in PHP
where the input is plain data. A new topic opens on Task, one with a draft
on Tests, and a Run turns to Tests.

**Run** (Ctrl Enter) tries the code on the examples, on the test shown and
on the tests of your own, and keeps nothing. **Submit** (Ctrl Shift Enter)
runs every test of the topic: it goes into the History, and a topic is
solved once a Submit passes them all.

**+ Your input**, after the chips, adds a test of your own, under Yours: its
input is JavaScript in a field for each argument, at first the input of the
test shown, selected, so a value pasted takes its place. The reference
solution works out what is expected for it as you type, and its tree is
drawn. A value cut short or of the wrong shape says so in place of the
expected one. Your tests are kept for each topic with the drafts, and
Remove takes one away, with an Undo. A topic whose tests start from a node
of a tree, not from args, has none.

After a Run in JavaScript, the tree a test starts from shows how the code
walked it: each node it read numbered in the order it first read it, the
node of the step shown lit. **Play** goes through the steps, ‹ and › take
one, the bar any; under it, what that step read (`Step 3 of 19: reads value
of node 2`), and at the last step of a run that threw, that it stopped
there. The walk comes from a second run of the code, apart from the one the
test judges, its tree's nodes behind Proxies that note each read; the first
400 steps are kept. Code that copies the tree with structuredClone walks
the copy, and the page says so. PHP runs, and topics whose tests start from
a node, show no walk.

A test that ends in an error marks the line of your code it was thrown on:
its background and number in red in the editor, scrolled into view, and
the line named after the message (`TypeError: … · line 11`). The mark
follows the test shown, and stays while the editor holds the code that
ran: a change takes it away, an undo back brings it again. In JavaScript
the line comes from the error's stack, the first frame of your code, and
for a syntax error, which has none, from a Worker that only parses the
code; in PHP from the error itself, or from PHP's own words for a parse
error. An error with no stack, a thrown string, marks nothing.

The tree topics came from two earlier pages, Tree Gym and Tree Lab: 91 of
them, in 13 groups, the tasks both pages had merged into one. The group
Arrays holds two topics on big data. The items of one array missing from
another, with up to 10,000,000 numbers in each: looking through the
second array for every item of the first runs out of time there, a Set
does not. The rows added, removed and changed between two versions of a
table, the diff a sync between two databases makes, with up to 1,000,000
rows in each: looking up each row with `find` runs out of time at
100,000, a Map by id does not. Their time limit is 20 s, where the others
have 4 s, and they are JavaScript only: their tests are made in
JavaScript, and the browser's PHP took 11 s over two arrays of 10 million
numbers, near its 15 s limit.

The group MongoDB is a practicum of four topics on writing to a collection:
insert or update by a key, replace in one `bulkWrite`, a field set only on
insert, and the counts a `bulkWrite` answers with. The code is MongoDB's
shell, mongosh, `db.products.updateOne(…)` as in the manual, and runs right
there, in the page's Worker, against a database in memory made for each
case: [mingo](https://github.com/kofrasa/mingo) matches the filters and
applies the update operators, and a layer of ours adds what the server does
around them, as MongoDB's manual describes it: _id, unique indexes, upsert and
$setOnInsert, replaceOne, bulkWrite and the results of each call. A test
compares the collection after the call, and the value returned; the _id the
database made is left out, and a topic of one call fails when the code calls
the database more than once. mingo loads from jsDelivr at the first MongoDB
topic run. It is the database in the page, not MongoDB itself: what MongoDB's
manual does not describe, such as the order of documents a find gives with no
sort, may differ.

A case's time limit counts its attempt alone: it starts again once the
reference solution has given the expected value.

## Files

- [src/practice.html](../src/practice.html): the page.
- [src/practice/topics.js](../src/practice/topics.js): the topics, as data.
- [src/practice/engine.js](../src/practice/engine.js): the Worker that runs
  the code of a topic on its cases, beside its reference solution.
- [src/practice/mongodb.js](../src/practice/mongodb.js): MongoDB's shell in
  that Worker, `db` and its collections, for the group MongoDB.

## Adding a case or a topic

A case is its args alone: `{label: 'A chain of three', args: [tree]}`.
Its expected value is what the topic's `solution` returns on the same
args, so a new case needs no expected value. The comment at the top of
`topics.js` says what each field of a topic means.

## Where the work is kept

In the browser's localStorage, on this device only: every draft, your own
tests, the solved marks and every Submit, with its time, result and code (the History
tab). **Save all** writes all of it into one JSON file; **Load** brings
such a file back, in place of what is there, with an Undo.

Each Submit also writes its code into the sandbox's workspace Practice, a
folder for each group and a file for each topic and language, so the
sandbox opens it beside the other snippets. With that workspace open in
the sandbox at the same time, the sandbox's next save writes over the
newer file.
