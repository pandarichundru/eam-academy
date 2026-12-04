/**
 * sql-tutorial.js — Comprehensive A-to-Z SQL Tutorial for EAM Academy
 */
window.SQL_TUTORIAL = {
  pedagogy: {
    axiom: 'Every SQL query operates on set algebra over relational keys: identify row grain before writing JOINs or SUMs.',
    loop: ['1. Predict expected row count & grain', '2. Inspect PK/FK keys on sample rows', '3. Run query against live EAM R5* schema', '4. Verify totals against independent buckets']
  },
  sections: [
    { id: 'foundations', title: '1. SQL Foundations', desc: 'set grain, logical execution order, NULL 3-valued logic & deterministic sorting' },
    { id: 'aggregation', title: '2. Aggregation & Grouping', desc: 'Grain collapse with GROUP BY, pre/post filtering (WHERE vs HAVING) & conditional KPIs' },
    { id: 'joins', title: '3. Joins & Relationships', desc: 'Relational preservation, composite keys (Part+Store, WO+Act), anti-joins & fan-out prevention' },
    { id: 'subqueries', title: '4. Subqueries, Set Ops & CTEs', desc: 'Decomposing multi-grain questions with CTEs, EXISTS vs IN & recursive R5STRUCTURES trees' },
    { id: 'functions', title: '5. Expressions, Strings & Dates', desc: 'Deterministic CASE logic, integer-division guards, meter delta & outage date arithmetic' },
    { id: 'windows', title: '6. Window Functions', desc: 'Analytical comparisons without collapsing grain: OVER, PARTITION BY, LAG & running totals' },
    { id: 'internals', title: '7. DDL, Indexes & Performance', desc: 'Primary/foreign invariants, EXPLAIN QUERY PLAN & SARGable EAM 11.6 query design' },
  ],
  chapters: [
    // ── SECTION 1: FOUNDATIONS ──────────────────────────────────────────────
    {
      id: 'intro',
      section: 'foundations',
      level: 'Beginner',
      title: 'SQL Introduction & Relational Model',
      summary: 'What SQL is, how relational tables store EAM data, and the difference between DQL, DML, and DDL.',
      explanation: [
        'SQL (Structured Query Language) is the standard language for querying and managing relational databases. In a relational database like Infor/HxGN EAM (backed by Oracle, SQL Server, or SQLite in this lab), data is stored in tables composed of rows (records) and columns (attributes).',
        'Every well-designed table has a Primary Key (PK) — one or more columns that uniquely identify each row (e.g., OBJ_CODE + OBJ_ORG in R5OBJECTS, or EVT_CODE in R5EVENTS). Foreign Keys (FK) link rows across tables (e.g., EVT_OBJECT references OBJ_CODE).',
        'SQL statements fall into four main sub-languages: DQL (Data Query Language: SELECT), DML (Data Manipulation: INSERT, UPDATE, DELETE), DDL (Data Definition: CREATE, ALTER, DROP), and DCL (Data Control: GRANT, REVOKE). EAM Academy’s SQL Labs enforce read-only DQL (SELECT and WITH) for safety.'
      ],
      syntax: `-- Basic read-only query structure\nSELECT column1, column2\nFROM table_name\nWHERE condition;`,
      exampleTitle: 'Inspect the first 5 equipment records in R5OBJECTS',
      sql: `SELECT OBJ_CODE, OBJ_DESC, OBJ_OBTYPE, OBJ_CRITICALITY\nFROM R5OBJECTS\nLIMIT 5;`,
      pitfalls: [
        { title: 'SQL is case-insensitive for keywords, not always for string data', detail: "SELECT and select mean the same thing, but WHERE OBJ_STATUS = 'A' may not match 'a' depending on database collation." },
        { title: 'Row order is never guaranteed without ORDER BY', detail: 'Even if rows appear in primary-key order today, database engines can return them in any order unless you specify ORDER BY.' }
      ],
      keyTakeaway: 'Think in sets and keys: know what each row represents (the grain) before writing a single SELECT.',
      quiz: {
        q: 'Which SQL sub-language does SELECT belong to?',
        options: ['DDL (Data Definition Language)', 'DQL (Data Query Language)', 'DCL (Data Control Language)', 'TCL (Transaction Control Language)'],
        answerIdx: 1,
        explain: 'SELECT is Data Query Language (DQL), used to retrieve data without modifying stored records.'
      }
    },
    {
      id: 'execution-order',
      section: 'foundations',
      level: 'Beginner',
      title: 'Logical Query Execution Order',
      summary: 'Why SQL executes FROM → WHERE → GROUP BY → HAVING → SELECT → OVER → ORDER BY → LIMIT.',
      explanation: [
        'You write a SQL query starting with SELECT, but the database engine does NOT execute SELECT first. It starts with FROM and JOINs to assemble the working dataset, then filters rows with WHERE.',
        'Next, GROUP BY collapses rows into groups, HAVING filters those groups, and only THEN does SELECT evaluate column expressions and assign column aliases.',
        'Finally, window functions (OVER) run, ORDER BY sorts the output, and LIMIT/OFFSET slices the final rows. Understanding this pipeline instantly explains why a SELECT alias cannot be used in WHERE, but CAN be used in ORDER BY.'
      ],
      syntax: `-- Written order vs Execution order:\n-- 5. SELECT col AS alias\n-- 1. FROM table_a JOIN table_b ON ...\n-- 2. WHERE row_condition\n-- 3. GROUP BY group_col\n-- 4. HAVING group_condition\n-- 6. ORDER BY alias\n-- 7. LIMIT n;`,
      exampleTitle: 'Alias defined in SELECT used in ORDER BY (step 5 before step 6)',
      sql: `SELECT EVT_TYPE, COUNT(*) AS wo_count\nFROM R5EVENTS\nWHERE EVT_STATUS IS NOT NULL\nGROUP BY EVT_TYPE\nHAVING COUNT(*) >= 1\nORDER BY wo_count DESC;`,
      pitfalls: [
        { title: 'Using a SELECT alias inside WHERE', detail: 'WHERE executes at step 2, before SELECT (step 5). Write the full expression in WHERE, or wrap the query in a CTE.' },
        { title: 'Filtering a LEFT JOIN right-table column in WHERE', detail: 'Because WHERE runs immediately after FROM/JOIN, WHERE right_col = "X" discards all NULL-padded unmatched rows, turning LEFT JOIN into INNER JOIN.' }
      ],
      keyTakeaway: 'Memorize FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT — it solves 80% of SQL debugging.',
      quiz: {
        q: 'Which clause executes FIRST in a SQL SELECT statement?',
        options: ['SELECT', 'WHERE', 'FROM / JOIN', 'ORDER BY'],
        answerIdx: 2,
        explain: 'The engine must identify and join the source tables (FROM / JOIN) before it can filter, group, or project columns.'
      }
    },
    {
      id: 'select-distinct',
      section: 'foundations',
      level: 'Beginner',
      title: 'SELECT, Column Aliases & DISTINCT',
      summary: 'Projecting specific columns, renaming output with AS, and removing duplicate rows with DISTINCT.',
      explanation: [
        'SELECT specifies which columns or computed expressions appear in the result. Always list explicit columns in production queries instead of SELECT * to reduce I/O and prevent schema-change breakage.',
        'Use AS to give a column a readable alias (e.g., EVT_DURATION * 24 AS duration_hours).',
        'DISTINCT removes duplicate combinations across ALL selected columns. Note that SELECT DISTINCT a, b deduplicates pairs of (a, b), not just a.'
      ],
      syntax: `SELECT DISTINCT col1 AS alias1, col2\nFROM table_name;`,
      exampleTitle: 'List unique work order types and statuses in R5EVENTS',
      sql: `SELECT DISTINCT EVT_TYPE AS work_type, EVT_STATUS AS status_code\nFROM R5EVENTS\nORDER BY EVT_TYPE, EVT_STATUS;`,
      pitfalls: [
        { title: 'Thinking DISTINCT applies to only one column', detail: 'DISTINCT is a row-level modifier on the entire SELECT list. SELECT DISTINCT a, b keeps duplicate values of a as long as b differs.' },
        { title: 'Using DISTINCT to hide a broken JOIN', detail: 'If a join duplicates rows because of a missing key, slapping DISTINCT on top masks the bug and hurts performance. Fix the join grain instead.' }
      ],
      keyTakeaway: 'Use explicit column lists and treat DISTINCT as a deliberate deduplication tool, never a band-aid for a bad join.',
      quiz: {
        q: 'What does SELECT DISTINCT EVT_TYPE, EVT_STATUS FROM R5EVENTS return?',
        options: ['Only unique EVT_TYPE values', 'Unique combinations of (EVT_TYPE, EVT_STATUS)', 'Only rows where EVT_TYPE equals EVT_STATUS', 'A syntax error'],
        answerIdx: 1,
        explain: 'DISTINCT always applies to the complete tuple of columns listed in the SELECT clause.'
      }
    },
    {
      id: 'where-operators',
      section: 'foundations',
      level: 'Beginner',
      title: 'WHERE & Comparison Operators',
      summary: 'Filtering rows accurately with =, <>, !=, <, >, <=, and >=.',
      explanation: [
        'The WHERE clause filters rows before any grouping or projection occurs. Only rows for which the predicate evaluates to TRUE are kept (rows evaluating to FALSE or UNKNOWN are excluded).',
        'Standard comparison operators are = (equal), <> or != (not equal), < (less than), > (greater than), <= (less than or equal), and >= (greater than or equal).',
        'String literals must be wrapped in single quotes (\'A\'), while numbers are written bare (10). Double quotes are for identifiers like column or table names.'
      ],
      syntax: `SELECT col1, col2\nFROM table_name\nWHERE col1 = 'VALUE' AND col2 >= 5;`,
      exampleTitle: 'Find work orders with duration greater than 2',
      sql: `SELECT EVT_CODE, EVT_OBJECT, EVT_TYPE, EVT_DURATION\nFROM R5EVENTS\nWHERE EVT_DURATION > 2\nORDER BY EVT_DURATION DESC;`,
      pitfalls: [
        { title: 'Using = NULL instead of IS NULL', detail: 'In SQL, NULL = NULL evaluates to UNKNOWN (falsy in WHERE). Never compare to NULL with = or <>.' },
        { title: 'Double quotes vs single quotes', detail: 'In ANSI SQL and SQLite, single quotes denote string literals (\'C\') and double quotes denote identifiers ("EVT_CODE").' }
      ],
      keyTakeaway: 'WHERE keeps only rows where the condition evaluates strictly to TRUE — never UNKNOWN or FALSE.',
      quiz: {
        q: 'Which operator is ANSI-standard for "not equal"?',
        options: ['~=', '<>', '=/=', 'NOT =='],
        answerIdx: 1,
        explain: '<> is the ANSI SQL standard not-equal operator (most engines including SQLite also accept !=).'
      }
    },
    {
      id: 'logical-in-between',
      section: 'foundations',
      level: 'Beginner',
      title: 'AND, OR, NOT, IN & BETWEEN',
      summary: 'Combining multiple filter conditions safely with parentheses, IN lists, and inclusive BETWEEN ranges.',
      explanation: [
        'AND requires both conditions to be TRUE; OR requires at least one to be TRUE; NOT inverts a boolean result.',
        'Operator precedence matters: NOT binds tightest, then AND, then OR. Mixing AND and OR without parentheses is one of the most common SQL logic bugs.',
        'IN (v1, v2, ...) is shorthand for multiple OR equality checks. BETWEEN low AND high is INCLUSIVE on both endpoints (low <= x AND x <= high).'
      ],
      syntax: `SELECT *\nFROM table_name\nWHERE (col1 = 'A' OR col1 = 'B')\n  AND col2 BETWEEN 1 AND 10\n  AND col3 IN ('JOB', 'PPM');`,
      exampleTitle: 'Filter work orders by type list and duration range',
      sql: `SELECT EVT_CODE, EVT_TYPE, EVT_RSTATUS, EVT_DURATION\nFROM R5EVENTS\nWHERE EVT_TYPE IN ('JOB', 'PPM')\n  AND EVT_DURATION BETWEEN 1 AND 10\nORDER BY EVT_CODE;`,
      pitfalls: [
        { title: 'Omitting parentheses around OR with AND', detail: "WHERE type = 'JOB' OR type = 'PPM' AND status = 'C' is parsed as type = 'JOB' OR (type = 'PPM' AND status = 'C')!" },
        { title: 'BETWEEN with timestamps', detail: "WHERE dt BETWEEN '2026-01-01' AND '2026-01-31' treats '2026-01-31' as midnight 00:00:00, missing afternoon rows on Jan 31. Prefer dt >= '2026-01-01' AND dt < '2026-02-01'." }
      ],
      keyTakeaway: 'Always wrap mixed OR conditions in parentheses, and remember BETWEEN is inclusive on both ends.',
      quiz: {
        q: 'In SQL, which operator has higher precedence when no parentheses are used?',
        options: ['OR', 'AND', 'They have equal precedence (left-to-right)', 'Depends on column type'],
        answerIdx: 1,
        explain: 'AND has higher precedence than OR, so A OR B AND C is evaluated as A OR (B AND C).'
      }
    },
    {
      id: 'like-patterns',
      section: 'foundations',
      level: 'Beginner',
      title: 'Pattern Matching (LIKE & Wildcards)',
      summary: 'Searching text prefixes, substrings, and fixed-length codes with %, _, and ESCAPE.',
      explanation: [
        'LIKE matches string patterns using two wildcards: % (matches zero or more characters) and _ (matches exactly one character).',
        'For example, \'PUMP%\' matches anything starting with PUMP, \'%SEAL%\' matches anything containing SEAL, and \'WO-____\' matches WO- followed by 4 characters.',
        'If you need to search for a literal % or _ character (like EAM user codes with underscores), use the ESCAPE clause: LIKE \'R5\\_%\' ESCAPE \'\\\'.'
      ],
      syntax: `SELECT col1, col2\nFROM table_name\nWHERE col1 LIKE 'PREFIX%';`,
      exampleTitle: 'Find equipment whose description mentions Pump or Motor',
      sql: `SELECT OBJ_CODE, OBJ_DESC, OBJ_OBTYPE\nFROM R5OBJECTS\nWHERE OBJ_DESC LIKE '%Pump%' OR OBJ_DESC LIKE '%Motor%'\nORDER BY OBJ_CODE;`,
      pitfalls: [
        { title: 'Leading wildcard (%term) prevents index usage', detail: "LIKE 'PUMP%' can use a B-tree index range scan, whereas LIKE '%PUMP%' forces a full table scan on large tables." },
        { title: 'Case sensitivity differs across databases', detail: 'SQLite LIKE is case-insensitive for ASCII letters by default (unless PRAGMA case_sensitive_like is ON); PostgreSQL LIKE is case-sensitive (use ILIKE).' }
      ],
      keyTakeaway: 'Prefer prefix patterns (term%) when possible so the database can still use an index.',
      quiz: {
        q: 'What does the underscore (_) wildcard match in a SQL LIKE pattern?',
        options: ['Zero or more characters', 'One or more digits', 'Exactly one character', 'A whitespace character only'],
        answerIdx: 2,
        explain: 'In SQL LIKE, _ matches any single character, while % matches zero or more characters.'
      }
    },
    {
      id: 'null-handling',
      section: 'foundations',
      level: 'Beginner',
      title: 'NULLs & 3-Valued Logic',
      summary: 'Working with missing data using IS NULL, COALESCE, NULLIF, and avoiding 3-valued logic traps.',
      explanation: [
        'NULL represents a missing, unknown, or inapplicable value — it is NOT zero, NOT an empty string \'\', and NOT a space.',
        'Because NULL means unknown, any comparison with NULL (=, <>, <, >) returns UNKNOWN rather than TRUE or FALSE. That is SQL’s 3-valued logic (TRUE, FALSE, UNKNOWN).',
        'Use IS NULL or IS NOT NULL to test for NULLs. Use COALESCE(a, b, default) to return the first non-NULL expression, and NULLIF(a, b) to turn a sentinel value (like 0) into NULL to avoid division by zero.'
      ],
      syntax: `SELECT COALESCE(col1, 'N/A') AS safe_val,\n       num / NULLIF(denom, 0) AS safe_ratio\nFROM table_name\nWHERE col2 IS NOT NULL;`,
      exampleTitle: 'Safely display EVT_PPM and compute hours per booked record',
      sql: `SELECT EVT_CODE, COALESCE(EVT_PPM, 'Reactive (No PM)') AS pm_plan, EVT_DURATION\nFROM R5EVENTS\nORDER BY EVT_CODE\nLIMIT 10;`,
      pitfalls: [
        { title: 'NOT IN (subquery) returns 0 rows if subquery yields a single NULL', detail: "x NOT IN (1, NULL) expands to x <> 1 AND x <> NULL, which is UNKNOWN for every row! Always filter WHERE col IS NOT NULL or use NOT EXISTS." },
        { title: 'Arithmetic with NULL yields NULL', detail: '100 + NULL evaluates to NULL. Wrap nullable numeric columns in COALESCE(col, 0) before adding.' }
      ],
      keyTakeaway: 'Use IS NULL / IS NOT NULL to test for NULLs, COALESCE to provide defaults, and NULLIF(x, 0) to guard division.',
      quiz: {
        q: 'What does 10 + NULL evaluate to in SQL?',
        options: ['10', '0', 'NULL', 'A runtime error'],
        answerIdx: 2,
        explain: 'In SQL, arithmetic operations involving NULL propagate NULL.'
      }
    },
    {
      id: 'order-limit',
      section: 'foundations',
      level: 'Beginner',
      title: 'ORDER BY, LIMIT & OFFSET',
      summary: 'Sorting by multiple columns, controlling NULL placement, and paginating results.',
      explanation: [
        'ORDER BY sorts the final result set after SELECT. Each column can be sorted ASC (ascending, default) or DESC (descending).',
        'You can sort by multiple columns: ORDER BY EVT_TYPE ASC, EVT_DURATION DESC sorts by type alphabetically, and within each type sorts longest duration first.',
        'LIMIT n caps the number of returned rows; OFFSET k skips the first k rows (useful for pagination, though keyset pagination WHERE id > last_id is faster on large tables).'
      ],
      syntax: `SELECT col1, col2\nFROM table_name\nORDER BY col1 ASC, col2 DESC\nLIMIT 10 OFFSET 0;`,
      exampleTitle: 'Top 5 costliest booked labor entries',
      sql: `SELECT BOO_CODE, BOO_EVENT, BOO_TRADE, BOO_HOURS, BOO_COST\nFROM R5BOOKEDHOURS\nORDER BY BOO_COST DESC, BOO_CODE ASC\nLIMIT 5;`,
      pitfalls: [
        { title: 'Ties in ORDER BY with LIMIT cause non-deterministic pagination', detail: 'If multiple rows have the same BOO_COST, add a unique tie-breaker like BOO_CODE ASC so page 1 and page 2 never overlap or skip rows.' },
        { title: 'High OFFSET values are slow', detail: 'OFFSET 100000 still forces the engine to sort and discard 100,000 rows before returning 10.' }
      ],
      keyTakeaway: 'Always include a unique tie-breaker column in ORDER BY when using LIMIT for pagination.',
      quiz: {
        q: 'What is the default sort direction of ORDER BY if neither ASC nor DESC is specified?',
        options: ['DESC', 'ASC', 'Insertion order', 'Random'],
        answerIdx: 1,
        explain: 'ORDER BY defaults to ASC (ascending) for each column unless DESC is explicitly specified.'
      }
    },

    // ── SECTION 2: AGGREGATION & GROUPING ──────────────────────────────────
    {
      id: 'aggregates',
      section: 'aggregation',
      level: 'Beginner',
      title: 'Aggregate Functions (COUNT, SUM, AVG, MIN, MAX)',
      summary: 'Summarizing multiple rows into single metrics and understanding COUNT(*) vs COUNT(col).',
      explanation: [
        'Aggregate functions collapse multiple rows into a single summary value: COUNT, SUM, AVG, MIN, and MAX.',
        'Crucial distinction: COUNT(*) counts all rows in the group (including rows with NULLs). COUNT(col) counts only rows where col IS NOT NULL. COUNT(DISTINCT col) counts unique non-NULL values.',
        'AVG(col) divides SUM(col) by COUNT(col) — meaning NULLs are ignored in the denominator, NOT treated as 0!'
      ],
      syntax: `SELECT COUNT(*) AS total_rows,\n       COUNT(col) AS non_null_rows,\n       SUM(num_col) AS total_sum,\n       ROUND(AVG(num_col), 2) AS avg_val\nFROM table_name;`,
      exampleTitle: 'Compare COUNT(*) vs COUNT(EVT_PPM) on R5EVENTS',
      sql: `SELECT COUNT(*) AS total_work_orders,\n       COUNT(EVT_PPM) AS pm_work_orders,\n       ROUND(AVG(EVT_DURATION), 2) AS avg_duration,\n       MAX(EVT_DURATION) AS max_duration\nFROM R5EVENTS;`,
      pitfalls: [
        { title: 'COUNT(*) on a LEFT JOIN counts unmatched NULL rows as 1', detail: 'When counting child records after a LEFT JOIN (e.g., work orders per asset), use COUNT(EVT_CODE), never COUNT(*), or idle assets show 1 instead of 0.' },
        { title: 'AVG(col) ignores NULLs', detail: 'If 2 rows have 10 and NULL, AVG is 10, not 5. Use AVG(COALESCE(col, 0)) if NULL should count as zero.' }
      ],
      keyTakeaway: 'Use COUNT(*) to count rows and COUNT(col) to count non-NULL occurrences — especially after a LEFT JOIN.',
      quiz: {
        q: 'Given values [10, NULL, 20], what does AVG(val) return?',
        options: ['10', '15', 'NULL', '30'],
        answerIdx: 1,
        explain: 'Aggregate functions ignore NULLs (except COUNT(*)), so AVG averages 10 and 20 → (10 + 20) / 2 = 15.'
      }
    },
    {
      id: 'group-by',
      section: 'aggregation',
      level: 'Beginner',
      title: 'GROUP BY & Result Granularity',
      summary: 'Collapsing rows by one or more dimensions and enforcing the non-aggregated column rule.',
      explanation: [
        'GROUP BY partitions rows into buckets that share identical values in the grouping columns, then runs aggregate functions once per bucket.',
        'The golden rule of GROUP BY: every column in SELECT that is NOT inside an aggregate function (SUM, COUNT, etc.) MUST appear in the GROUP BY clause.',
        'Before writing GROUP BY, state your target grain in plain English: e.g., "one row per trade" (GROUP BY BOO_TRADE) or "one row per work order + activity" (GROUP BY BOO_EVENT, BOO_ACT).'
      ],
      syntax: `SELECT group_col1, group_col2, SUM(metric) AS total\nFROM table_name\nGROUP BY group_col1, group_col2\nORDER BY total DESC;`,
      exampleTitle: 'Total booked hours and labor cost by trade',
      sql: `SELECT BOO_TRADE, COUNT(*) AS entries, SUM(BOO_HOURS) AS total_hours, ROUND(SUM(BOO_COST), 2) AS total_cost\nFROM R5BOOKEDHOURS\nGROUP BY BOO_TRADE\nORDER BY total_cost DESC;`,
      pitfalls: [
        { title: 'Selecting an ungrouped column', detail: 'Standard SQL rejects SELECT BOO_TRADE, BOO_PERSON, SUM(BOO_COST) GROUP BY BOO_TRADE. SQLite may silently pick an arbitrary row — always include every non-aggregated SELECT column in GROUP BY.' },
        { title: 'NULLs form their own group', detail: 'All rows with NULL in the GROUP BY column are grouped together into a single NULL bucket.' }
      ],
      keyTakeaway: 'Every non-aggregated column in SELECT belongs in GROUP BY — define the output grain first.',
      quiz: {
        q: 'How do multiple NULL values in a GROUP BY column behave?',
        options: ['They are excluded from results', 'Each NULL forms a separate group', 'All NULLs are grouped into one group', 'It throws a division-by-zero error'],
        answerIdx: 2,
        explain: 'Unlike = comparisons, GROUP BY treats all NULL values as equal and places them into a single NULL group.'
      }
    },
    {
      id: 'having',
      section: 'aggregation',
      level: 'Intermediate',
      title: 'HAVING vs WHERE',
      summary: 'Filtering individual rows before grouping (WHERE) vs filtering aggregated groups after grouping (HAVING).',
      explanation: [
        'WHERE filters individual rows BEFORE GROUP BY runs. It cannot reference aggregate functions like SUM() or COUNT().',
        'HAVING filters groups AFTER GROUP BY and aggregates are computed. For example, "only trades with more than 100 total labor cost" must be in HAVING.',
        'Performance tip: Always put non-aggregate filters (like EVT_TYPE = \'JOB\') in WHERE rather than HAVING so fewer rows enter the grouping step.'
      ],
      syntax: `SELECT group_col, SUM(metric) AS total\nFROM table_name\nWHERE row_filter = 'X'\nGROUP BY group_col\nHAVING SUM(metric) > 100;`,
      exampleTitle: 'Assets with at least 2 work orders',
      sql: `SELECT EVT_OBJECT, COUNT(*) AS wo_count\nFROM R5EVENTS\nWHERE EVT_OBJECT IS NOT NULL\nGROUP BY EVT_OBJECT\nHAVING COUNT(*) >= 2\nORDER BY wo_count DESC;`,
      pitfalls: [
        { title: 'Putting row-level filters in HAVING', detail: 'HAVING EVT_TYPE = "JOB" only works if EVT_TYPE is in GROUP BY, and it wastes work grouping rows that should have been discarded in WHERE.' },
        { title: 'Putting aggregate functions in WHERE', detail: 'WHERE COUNT(*) > 2 is always a syntax error because aggregates do not exist yet at step 2.' }
      ],
      keyTakeaway: 'Filter rows early with WHERE; filter aggregated groups after grouping with HAVING.',
      quiz: {
        q: 'Which query correctly finds stores with total stock quantity under 20?',
        options: [
          'SELECT STO_STORE FROM R5STOCK WHERE SUM(STO_QTY) < 20 GROUP BY STO_STORE',
          'SELECT STO_STORE FROM R5STOCK GROUP BY STO_STORE HAVING SUM(STO_QTY) < 20',
          'SELECT STO_STORE FROM R5STOCK HAVING STO_QTY < 20',
          'SELECT STO_STORE FROM R5STOCK ORDER BY SUM(STO_QTY) < 20'
        ],
        answerIdx: 1,
        explain: 'Aggregate conditions like SUM(STO_QTY) < 20 must go in HAVING after GROUP BY.'
      }
    },
    {
      id: 'conditional-agg',
      section: 'aggregation',
      level: 'Intermediate',
      title: 'Conditional Aggregation (Pivot KPIs)',
      summary: 'Using CASE WHEN inside SUM() or COUNT() to compute multiple breakdown columns in one table scan.',
      explanation: [
        'Instead of running three separate queries to count Preventive (PPM), Breakdown (JOB), and Total work orders per asset, you can place a CASE WHEN expression inside SUM() or COUNT().',
        'Pattern: SUM(CASE WHEN condition THEN 1 ELSE 0 END) or COUNT(CASE WHEN condition THEN 1 END). Remember that COUNT ignores NULLs, so omitting ELSE defaults to NULL and works cleanly.',
        'This is the cleanest, fastest way to build cross-tab / pivot summaries in SQL.'
      ],
      syntax: `SELECT group_col,\n       COUNT(*) AS total,\n       SUM(CASE WHEN type = 'PPM' THEN 1 ELSE 0 END) AS ppm_count,\n       SUM(CASE WHEN type = 'JOB' THEN 1 ELSE 0 END) AS job_count\nFROM table_name\nGROUP BY group_col;`,
      exampleTitle: 'Work order breakdown (JOB vs PPM vs Total) per asset',
      sql: `SELECT EVT_OBJECT,\n       COUNT(*) AS total_wos,\n       SUM(CASE WHEN EVT_TYPE = 'JOB' THEN 1 ELSE 0 END) AS breakdown_wos,\n       SUM(CASE WHEN EVT_TYPE = 'PPM' THEN 1 ELSE 0 END) AS pm_wos\nFROM R5EVENTS\nGROUP BY EVT_OBJECT\nORDER BY total_wos DESC;`,
      pitfalls: [
        { title: 'Using COUNT(CASE WHEN cond THEN 1 ELSE 0 END)', detail: 'Watch out! COUNT(0) counts 0 as a non-NULL value! With COUNT, either omit ELSE (so it returns NULL) or use SUM(... ELSE 0 END).' }
      ],
      keyTakeaway: 'Use SUM(CASE WHEN ... THEN 1 ELSE 0 END) to pivot multiple KPIs in a single pass.',
      quiz: {
        q: 'Why does COUNT(CASE WHEN EVT_TYPE = \'PPM\' THEN 1 ELSE 0 END) return the total row count instead of just PPM rows?',
        options: ['CASE cannot be used inside COUNT', '0 is non-NULL, so COUNT counts both 1 and 0', 'PPM is case-sensitive', 'COUNT requires DISTINCT'],
        answerIdx: 1,
        explain: 'COUNT(expr) counts every non-NULL value, including 0. Omit ELSE 0 or use SUM() instead.'
      }
    },

    // ── SECTION 3: JOINS & RELATIONSHIPS ────────────────────────────────────
    {
      id: 'inner-join',
      section: 'joins',
      level: 'Beginner',
      title: 'INNER JOIN (N:1 Lookups)',
      summary: 'Combining matching rows across tables using explicit JOIN ... ON syntax.',
      explanation: [
        'INNER JOIN returns only rows that have matching key values in BOTH tables. In EAM, this is most commonly an N:1 lookup: many work orders (R5EVENTS) joining to one equipment record (R5OBJECTS).',
        'Always use explicit ANSI JOIN ... ON syntax and table aliases (e, o) instead of comma-separated tables in FROM. Always qualify every column in multi-table queries.',
        'Check cardinality before joining: if each EVT_OBJECT matches at most one OBJ_CODE, the row count stays <= R5EVENTS.'
      ],
      syntax: `SELECT a.col1, b.col2\nFROM table_a a\nINNER JOIN table_b b\n  ON a.fk_col = b.pk_col;`,
      exampleTitle: 'Join work orders to equipment descriptions and criticality',
      sql: `SELECT e.EVT_CODE, e.EVT_TYPE, e.EVT_OBJECT, o.OBJ_DESC, o.OBJ_CRITICALITY\nFROM R5EVENTS e\nINNER JOIN R5OBJECTS o\n  ON e.EVT_OBJECT = o.OBJ_CODE AND e.EVT_OBJECT_ORG = o.OBJ_ORG\nORDER BY e.EVT_CODE\nLIMIT 10;`,
      pitfalls: [
        { title: 'Joining on description instead of code + org', detail: 'Descriptions are not unique! In EAM, multi-org tables require both the code and org columns (e.g., EVT_OBJECT = OBJ_CODE AND EVT_OBJECT_ORG = OBJ_ORG).' }
      ],
      keyTakeaway: 'Always join on full primary/foreign keys (including _ORG in EAM) using explicit JOIN ... ON.',
      quiz: {
        q: 'What happens in an INNER JOIN when a row in the left table has no match in the right table?',
        options: ['It appears with NULLs on the right', 'It is excluded from the result', 'It throws an error', 'It duplicates the previous row'],
        answerIdx: 1,
        explain: 'INNER JOIN keeps only rows where the ON condition matches in both tables.'
      }
    },
    {
      id: 'left-join',
      section: 'joins',
      level: 'Intermediate',
      title: 'LEFT JOIN & Unmatched Rows',
      summary: 'Preserving all rows from the left table and avoiding the WHERE filter trap.',
      explanation: [
        'LEFT JOIN (or LEFT OUTER JOIN) returns ALL rows from the left table, plus matching rows from the right table. When no match exists on the right, all right-table columns are NULL.',
        'In EAM, use LEFT JOIN when reporting on all equipment — including assets that have zero work orders — or all parts including those with zero stock.',
        'Critical rule: any filter on the right table MUST go in the ON clause, NOT in WHERE! Putting right_table.col = "X" in WHERE rejects all NULL-padded rows and silently converts your LEFT JOIN into an INNER JOIN.'
      ],
      syntax: `SELECT l.id, COUNT(r.id) AS child_count\nFROM left_table l\nLEFT JOIN right_table r\n  ON l.id = r.parent_id AND r.status = 'OPEN'\nGROUP BY l.id;`,
      exampleTitle: 'All equipment and their work order counts (including 0-WO assets)',
      sql: `SELECT o.OBJ_CODE, o.OBJ_DESC, COUNT(e.EVT_CODE) AS wo_count\nFROM R5OBJECTS o\nLEFT JOIN R5EVENTS e\n  ON o.OBJ_CODE = e.EVT_OBJECT AND o.OBJ_ORG = e.EVT_OBJECT_ORG\nGROUP BY o.OBJ_CODE, o.OBJ_DESC\nORDER BY wo_count ASC, o.OBJ_CODE;`,
      pitfalls: [
        { title: 'COUNT(*) instead of COUNT(right_pk)', detail: 'COUNT(*) returns 1 for an asset with zero work orders because the NULL-padded row still exists. Always count a non-null key from the right table: COUNT(e.EVT_CODE).' },
        { title: 'Filtering the right table in WHERE', detail: "WHERE e.EVT_TYPE = 'JOB' drops assets with no work orders! Put AND e.EVT_TYPE = 'JOB' inside the LEFT JOIN's ON clause." }
      ],
      keyTakeaway: 'Put right-table filters in ON (not WHERE) and use COUNT(right_key) to preserve zero-count rows.',
      quiz: {
        q: 'Where should you place e.EVT_TYPE = \'PPM\' if you still want assets with zero PM work orders to appear?',
        options: ['In the WHERE clause', 'In the LEFT JOIN ... ON clause', 'In the HAVING clause', 'In ORDER BY'],
        answerIdx: 1,
        explain: 'Placing the filter in ON restricts which right-table rows match while still preserving every left-table row.'
      }
    },
    {
      id: 'self-join',
      section: 'joins',
      level: 'Intermediate',
      title: 'SELF JOIN (Hierarchies & Pairwise Comparisons)',
      summary: 'Joining a table to itself using distinct aliases to resolve parent-child relationships.',
      explanation: [
        'A SELF JOIN joins a table to itself, giving the two references different aliases (e.g., parent and child).',
        'In EAM, R5STRUCTURES stores parent-child equipment links (STC_PARENT → STC_CHILD). Joining R5STRUCTURES to R5OBJECTS twice (once for parent description, once for child description) lets you display readable asset hierarchies.',
        'Self joins are also used to compare two rows in the same table, such as finding sequential meter readings or duplicate records.'
      ],
      syntax: `SELECT p.OBJ_CODE AS parent_code, p.OBJ_DESC AS parent_desc,\n       c.OBJ_CODE AS child_code, c.OBJ_DESC AS child_desc\nFROM R5STRUCTURES s\nJOIN R5OBJECTS p ON s.STC_PARENT = p.OBJ_CODE AND s.STC_PARENT_ORG = p.OBJ_ORG\nJOIN R5OBJECTS c ON s.STC_CHILD  = c.OBJ_CODE AND s.STC_CHILD_ORG  = c.OBJ_ORG;`,
      exampleTitle: 'Resolve parent and child equipment names from R5STRUCTURES',
      sql: `SELECT s.STC_PARENT, p.OBJ_DESC AS parent_desc, s.STC_CHILD, c.OBJ_DESC AS child_desc\nFROM R5STRUCTURES s\nJOIN R5OBJECTS p ON s.STC_PARENT = p.OBJ_CODE AND s.STC_PARENT_ORG = p.OBJ_ORG\nJOIN R5OBJECTS c ON s.STC_CHILD  = c.OBJ_CODE AND s.STC_CHILD_ORG  = c.OBJ_ORG\nORDER BY s.STC_PARENT, s.STC_CHILD;`,
      pitfalls: [
        { title: 'Forgetting to qualify columns with the alias', detail: 'When the same table appears twice, unqualified column names cause an "ambiguous column name" error.' }
      ],
      keyTakeaway: 'A self join is just a normal join with two distinct aliases for the same table.',
      quiz: {
        q: 'What is required whenever you join a table to itself?',
        options: ['A FULL OUTER JOIN', 'Two distinct table aliases', 'A recursive CTE', 'A temporary table'],
        answerIdx: 1,
        explain: 'Distinct aliases let SQL tell the two instances of the same table apart.'
      }
    },
    {
      id: 'composite-joins',
      section: 'joins',
      level: 'Intermediate',
      title: 'Composite Keys & Fan-Out Traps',
      summary: 'Why omitting part of a composite key (or joining two 1:N tables) silently multiplies totals.',
      explanation: [
        'Many EAM tables have composite primary keys. For example, R5ACTIVITIES is keyed by (ACT_EVENT, ACT_ACT) — one work order can have activities 10, 20, 30.',
        'If you join R5ACTIVITIES to R5BOOKEDHOURS using only ON a.ACT_EVENT = b.BOO_EVENT and omit AND a.ACT_ACT = b.BOO_ACT, every booked hour row matches EVERY activity on that work order, multiplying labor cost by 3×!',
        'A similar fan-out happens when joining two independent 1:N child tables (like R5BOOKEDHOURS and R5ISSUES) directly to R5EVENTS before aggregating. Always pre-aggregate each child table in a CTE first.'
      ],
      syntax: `-- Safe composite key join\nSELECT a.ACT_EVENT, a.ACT_ACT, a.ACT_EST, COALESCE(SUM(b.BOO_HOURS), 0) AS actual_hrs\nFROM R5ACTIVITIES a\nLEFT JOIN R5BOOKEDHOURS b\n  ON a.ACT_EVENT = b.BOO_EVENT AND a.ACT_ACT = b.BOO_ACT\nGROUP BY a.ACT_EVENT, a.ACT_ACT, a.ACT_EST;`,
      exampleTitle: 'Compare estimated vs booked hours per work order activity',
      sql: `SELECT a.ACT_EVENT, a.ACT_ACT, a.ACT_TRADE, a.ACT_EST, COALESCE(SUM(b.BOO_HOURS), 0) AS booked_hours\nFROM R5ACTIVITIES a\nLEFT JOIN R5BOOKEDHOURS b\n  ON a.ACT_EVENT = b.BOO_EVENT AND a.ACT_ACT = b.BOO_ACT\nGROUP BY a.ACT_EVENT, a.ACT_ACT, a.ACT_TRADE, a.ACT_EST\nORDER BY a.ACT_EVENT, a.ACT_ACT;`,
      pitfalls: [
        { title: 'Joining two 1:N tables before summing', detail: 'If a work order has 3 labor rows and 4 material issue rows, joining them together creates 3 × 4 = 12 rows, inflating both SUM(BOO_COST) and SUM(ISS_QTY)!' }
      ],
      keyTakeaway: 'Verify the full composite key in every ON clause, and pre-aggregate 1:N branches before combining them.',
      quiz: {
        q: 'If a work order has 2 activities and 3 booked-hour rows, what happens if you join R5ACTIVITIES and R5BOOKEDHOURS only on EVENT (omitting ACT)?',
        options: ['You get 3 rows', 'You get 2 × 3 = 6 rows (fan-out)', 'SQLite rejects the join', 'You get 0 rows'],
        answerIdx: 1,
        explain: 'Omitting the activity key produces a Cartesian product within each work order, doubling the booked hours.'
      }
    },
    {
      id: 'anti-joins',
      section: 'joins',
      level: 'Intermediate',
      title: 'Anti-Joins (NOT EXISTS vs LEFT JOIN vs NOT IN)',
      summary: 'Finding rows in Table A that have no matching row in Table B without falling into the NULL trap.',
      explanation: [
        'An anti-join answers "which parents have NO children?" — e.g., which parts in R5PARTS have no stock rows, or which equipment has no work orders.',
        'There are three ways to write it: (1) NOT EXISTS (correlated subquery), (2) LEFT JOIN ... WHERE right_pk IS NULL, and (3) NOT IN (subquery).',
        'NOT EXISTS is the safest and clearest pattern in all SQL dialects because it handles NULLs gracefully and short-circuits on the first match.'
      ],
      syntax: `-- Pattern 1: NOT EXISTS (recommended)\nSELECT p.PAR_CODE, p.PAR_DESC\nFROM R5PARTS p\nWHERE NOT EXISTS (\n  SELECT 1 FROM R5STOCK s WHERE s.STO_PART = p.PAR_CODE AND s.STO_PART_ORG = p.PAR_ORG\n);`,
      exampleTitle: 'Find parts in R5PARTS with no inventory record in R5STOCK',
      sql: `SELECT p.PAR_CODE, p.PAR_DESC, p.PAR_UOM\nFROM R5PARTS p\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM R5STOCK s\n  WHERE s.STO_PART = p.PAR_CODE AND s.STO_PART_ORG = p.PAR_ORG\n)\nORDER BY p.PAR_CODE;`,
      pitfalls: [
        { title: 'NOT IN returns 0 rows if any subquery value is NULL', detail: 'Never use NOT IN (SELECT fk FROM ...) unless the column is guaranteed NOT NULL or explicitly filtered with IS NOT NULL.' }
      ],
      keyTakeaway: 'Prefer NOT EXISTS over NOT IN for anti-joins — it is immune to NULLs and expresses intent directly.',
      quiz: {
        q: 'Which anti-join pattern can silently return 0 rows if the subquery contains a single NULL?',
        options: ['NOT EXISTS', 'LEFT JOIN ... WHERE right_key IS NULL', 'NOT IN', 'EXCEPT'],
        answerIdx: 2,
        explain: 'NOT IN evaluates x <> NULL as UNKNOWN for every row, causing the entire WHERE clause to fail.'
      }
    },
    {
      id: 'cross-join',
      section: 'joins',
      level: 'Intermediate',
      title: 'CROSS JOIN & Cartesian Products',
      summary: 'Understanding M × N Cartesian combinations — when they are useful and how to spot accidental ones.',
      explanation: [
        'CROSS JOIN pairs every row in Table A with every row in Table B (producing M × N rows). It has no ON clause.',
        'Legitimate uses include generating a matrix of every Store × every Criticality tier, or every Date × every Shift before LEFT JOINing actual counts so zero-activity cells still appear.',
        'Accidental Cartesian products occur when you write FROM a, b without a WHERE join condition, or join on a constant/wrong column.'
      ],
      syntax: `SELECT a.col, b.col\nFROM table_a a\nCROSS JOIN table_b b;`,
      exampleTitle: 'Generate all Organization × Store combinations (sample)',
      sql: `SELECT o.ORG_CODE, s.STR_CODE, s.STR_DESC\nFROM R5ORGANIZATION o\nCROSS JOIN R5STORES s\nORDER BY o.ORG_CODE, s.STR_CODE\nLIMIT 10;`,
      pitfalls: [
        { title: 'Accidental CROSS JOIN on large tables', detail: 'Joining two 10,000-row tables without a key produces 100,000,000 rows and stalls the database.' }
      ],
      keyTakeaway: 'Use CROSS JOIN only when you intentionally want every M × N pair; otherwise always specify an ON key.',
      quiz: {
        q: 'If Table A has 4 rows and Table B has 5 rows, how many rows does A CROSS JOIN B return?',
        options: ['4', '5', '9', '20'],
        answerIdx: 3,
        explain: 'CROSS JOIN produces the Cartesian product: 4 × 5 = 20 rows.'
      }
    },

    // ── SECTION 4: SUBQUERIES, SET OPS & CTES ──────────────────────────────
    {
      id: 'subqueries',
      section: 'subqueries',
      level: 'Intermediate',
      title: 'Scalar, Inline & Correlated Subqueries',
      summary: 'Nesting queries inside WHERE, SELECT, and FROM, and how correlated subqueries execute per row.',
      explanation: [
        'A subquery is a SELECT nested inside another query. A scalar subquery returns a single value (1 row, 1 column) and can be used anywhere an expression is valid, such as WHERE EVT_DURATION > (SELECT AVG(EVT_DURATION) FROM R5EVENTS).',
        'A derived table (inline view) sits in the FROM clause: FROM (SELECT ...) sub.',
        'A correlated subquery references a column from the outer query (like WHERE EXISTS (SELECT 1 FROM R5EVENTS e WHERE e.EVT_OBJECT = o.OBJ_CODE)). Conceptually it evaluates once per outer row, though optimizers often rewrite it into a semi-join.'
      ],
      syntax: `SELECT EVT_CODE, EVT_DURATION\nFROM R5EVENTS\nWHERE EVT_DURATION > (SELECT AVG(EVT_DURATION) FROM R5EVENTS);`,
      exampleTitle: 'Work orders whose duration exceeds the overall average',
      sql: `SELECT EVT_CODE, EVT_OBJECT, EVT_TYPE, EVT_DURATION\nFROM R5EVENTS\nWHERE EVT_DURATION > (SELECT AVG(EVT_DURATION) FROM R5EVENTS)\nORDER BY EVT_DURATION DESC;`,
      pitfalls: [
        { title: 'Scalar subquery returning more than 1 row', detail: 'Using = (SELECT ...) fails with a runtime error if the inner query returns 2 or more rows. Use IN (...) or add LIMIT 1 / aggregate.' }
      ],
      keyTakeaway: 'Scalar subqueries must return at most 1 row and 1 column; use IN or EXISTS when multiple rows are possible.',
      quiz: {
        q: 'What happens if a subquery used with = returns 3 rows?',
        options: ['SQL picks the first row', 'SQL averages them', 'It raises a cardinality error', 'It acts like IN'],
        answerIdx: 2,
        explain: 'A scalar comparison (=, <, >) requires the subquery to return 0 or 1 row; multiple rows cause an error.'
      }
    },
    {
      id: 'set-ops',
      section: 'subqueries',
      level: 'Intermediate',
      title: 'Set Operations (UNION, UNION ALL, INTERSECT, EXCEPT)',
      summary: 'Stacking query results vertically and choosing UNION ALL vs UNION for speed.',
      explanation: [
        'Set operators combine the rows of two SELECT statements vertically. Both queries MUST return the same number of columns with compatible data types, and column names come from the FIRST SELECT.',
        'UNION removes duplicate rows (requiring a sort/hash); UNION ALL keeps all rows and is much faster when you know sets are disjoint or want duplicates.',
        'INTERSECT returns rows present in BOTH queries; EXCEPT (MINUS in Oracle) returns rows in the first query that are NOT in the second.'
      ],
      syntax: `SELECT code, 'Asset' AS kind FROM R5OBJECTS\nUNION ALL\nSELECT EVT_CODE, 'WorkOrder' FROM R5EVENTS;`,
      exampleTitle: 'Combine work order codes and part codes into one unified catalog',
      sql: `SELECT EVT_CODE AS item_code, 'Work Order' AS source_type FROM R5EVENTS\nUNION ALL\nSELECT PAR_CODE AS item_code, 'Part' AS source_type FROM R5PARTS\nORDER BY source_type, item_code\nLIMIT 12;`,
      pitfalls: [
        { title: 'Using UNION when UNION ALL is sufficient', detail: 'UNION forces an expensive deduplication pass across all columns. Default to UNION ALL unless deduplication is actually required.' },
        { title: 'Putting ORDER BY on the first SELECT', detail: 'In standard SQL, ORDER BY belongs once at the very end of the combined query.' }
      ],
      keyTakeaway: 'Default to UNION ALL for speed unless you specifically need duplicate rows removed.',
      quiz: {
        q: 'Which set operator returns rows that appear in the first SELECT but NOT in the second SELECT?',
        options: ['UNION ALL', 'INTERSECT', 'EXCEPT', 'CROSS JOIN'],
        answerIdx: 2,
        explain: 'EXCEPT (called MINUS in Oracle) returns the set difference: rows in A that are absent from B.'
      }
    },
    {
      id: 'cte',
      section: 'subqueries',
      level: 'Intermediate',
      title: 'Common Table Expressions (WITH / CTEs)',
      summary: 'Structuring multi-step queries cleanly and pre-aggregating 1:N tables before joining.',
      explanation: [
        'A Common Table Expression (CTE) is a named temporary result set defined with WITH name AS (...) at the top of your query. It exists only for that single statement.',
        'CTEs make complex queries readable top-to-bottom (step 1 → step 2 → final SELECT) instead of nesting subqueries inside subqueries.',
        'In EAM reporting, CTEs are essential for pre-aggregating independent child tables (e.g., labor cost per work order AND material cost per work order) to a 1:1 grain before joining them together.'
      ],
      syntax: `WITH labor AS (\n  SELECT BOO_EVENT, SUM(BOO_COST) AS labor_cost\n  FROM R5BOOKEDHOURS\n  GROUP BY BOO_EVENT\n)\nSELECT e.EVT_CODE, COALESCE(l.labor_cost, 0) AS labor_cost\nFROM R5EVENTS e\nLEFT JOIN labor l ON e.EVT_CODE = l.BOO_EVENT;`,
      exampleTitle: 'Pre-aggregate labor and material costs per work order using two CTEs',
      sql: `WITH labor AS (\n  SELECT BOO_EVENT, SUM(BOO_COST) AS labor_cost\n  FROM R5BOOKEDHOURS\n  GROUP BY BOO_EVENT\n),\nmaterials AS (\n  SELECT ISS_EVENT, SUM(ISS_QTY * ISS_PRICE) AS mat_cost\n  FROM R5ISSUES\n  GROUP BY ISS_EVENT\n)\nSELECT e.EVT_CODE,\n       ROUND(COALESCE(l.labor_cost, 0), 2) AS labor_cost,\n       ROUND(COALESCE(m.mat_cost, 0), 2) AS material_cost,\n       ROUND(COALESCE(l.labor_cost, 0) + COALESCE(m.mat_cost, 0), 2) AS total_cost\nFROM R5EVENTS e\nLEFT JOIN labor l ON e.EVT_CODE = l.BOO_EVENT\nLEFT JOIN materials m ON e.EVT_CODE = m.ISS_EVENT\nORDER BY total_cost DESC;`,
      pitfalls: [
        { title: 'Forgetting the comma between multiple CTEs', detail: 'Write WITH only once! Separate subsequent CTEs with a comma: WITH cte1 AS (...), cte2 AS (...) SELECT ...' }
      ],
      keyTakeaway: 'Use CTEs to pre-aggregate 1:N tables to a shared grain before joining — zero fan-out, high readability.',
      quiz: {
        q: 'How many WITH keywords are used when defining three CTEs in a single query?',
        options: ['Three (one per CTE)', 'One at the start, with commas between CTEs', 'None if using SQLite', 'Two'],
        answerIdx: 1,
        explain: 'You write WITH once before the first CTE and separate additional CTEs with commas.'
      }
    },
    {
      id: 'recursive-cte',
      section: 'subqueries',
      level: 'Advanced',
      title: 'Recursive CTEs (Hierarchy Traversal)',
      summary: 'Walking arbitrary-depth equipment or location trees with WITH RECURSIVE.',
      explanation: [
        'A normal self-join only walks 1 level of a hierarchy (parent → child). When an asset tree has unknown depth (Plant → Line → Skid → Pump → Seal), you need a Recursive CTE.',
        'A recursive CTE has two parts joined by UNION ALL: (1) an Anchor member (starting root nodes, depth = 0) and (2) a Recursive member that joins back to the CTE itself (depth + 1) until no new children are found.',
        'Always include a depth guard (e.g., WHERE depth < 10) in real systems to protect against accidental cycles in hierarchy data.'
      ],
      syntax: `WITH RECURSIVE tree AS (\n  SELECT STC_PARENT, STC_CHILD, 1 AS lvl\n  FROM R5STRUCTURES WHERE STC_PARENT = 'ROOT'\n  UNION ALL\n  SELECT s.STC_PARENT, s.STC_CHILD, t.lvl + 1\n  FROM R5STRUCTURES s\n  JOIN tree t ON s.STC_PARENT = t.STC_CHILD\n  WHERE t.lvl < 10\n)\nSELECT * FROM tree;`,
      exampleTitle: 'Traverse equipment hierarchy levels in R5STRUCTURES',
      sql: `WITH RECURSIVE tree AS (\n  SELECT STC_PARENT AS root_parent, STC_PARENT, STC_CHILD, 1 AS depth\n  FROM R5STRUCTURES\n  UNION ALL\n  SELECT t.root_parent, s.STC_PARENT, s.STC_CHILD, t.depth + 1\n  FROM R5STRUCTURES s\n  JOIN tree t ON s.STC_PARENT = t.STC_CHILD\n  WHERE t.depth < 6\n)\nSELECT root_parent, STC_PARENT AS parent, STC_CHILD AS child, depth\nFROM tree\nORDER BY root_parent, depth, child\nLIMIT 15;`,
      pitfalls: [
        { title: 'Infinite loop on cyclic data', detail: 'If A → B → A exists in structure data, an unguarded recursive CTE runs forever. Add WHERE depth < max_depth.' }
      ],
      keyTakeaway: 'Recursive CTEs pair an anchor SELECT with a UNION ALL recursive step and a depth limit.',
      quiz: {
        q: 'Which two parts make up a recursive CTE?',
        options: ['SELECT and ORDER BY', 'Anchor member and Recursive member joined by UNION ALL', 'GROUP BY and HAVING', 'INNER JOIN and CROSS JOIN'],
        answerIdx: 1,
        explain: 'The anchor seeds the starting rows, and the recursive member repeatedly joins to the CTE until empty.'
      }
    },

    // ── SECTION 5: FUNCTIONS & EXPRESSIONS ──────────────────────────────────
    {
      id: 'case-when',
      section: 'functions',
      level: 'Beginner',
      title: 'Conditional Logic (CASE WHEN)',
      summary: 'Bucketing values, mapping status codes to labels, and writing safe conditional expressions.',
      explanation: [
        'CASE WHEN brings if / else-if / else logic into SQL expressions. It comes in two forms: Searched CASE (CASE WHEN cond1 THEN val1 WHEN cond2 THEN val2 ELSE default END) and Simple CASE (CASE col WHEN \'A\' THEN ... END).',
        'Conditions are evaluated top-to-bottom and short-circuit on the FIRST matching WHEN branch.',
        'If no WHEN matches and ELSE is omitted, CASE returns NULL.'
      ],
      syntax: `SELECT EVT_CODE,\n       CASE\n         WHEN EVT_DURATION >= 8 THEN 'Long (8h+)'\n         WHEN EVT_DURATION >= 2 THEN 'Medium'\n         ELSE 'Quick'\n       END AS duration_tier\nFROM R5EVENTS;`,
      exampleTitle: 'Classify work orders by duration bucket and PM flag',
      sql: `SELECT EVT_CODE, EVT_DURATION,\n       CASE\n         WHEN EVT_DURATION >= 8 THEN 'Long (8+)'\n         WHEN EVT_DURATION >= 3 THEN 'Medium (3-7)'\n         WHEN EVT_DURATION IS NULL THEN 'Unknown'\n         ELSE 'Short (<3)'\n       END AS duration_bucket\nFROM R5EVENTS\nORDER BY EVT_CODE\nLIMIT 12;`,
      pitfalls: [
        { title: 'Overlapping WHEN conditions in wrong order', detail: 'If WHEN x >= 3 comes before WHEN x >= 8, a value of 10 matches >= 3 first and never reaches >= 8. Order thresholds from most specific to least specific.' },
        { title: 'Simple CASE col WHEN NULL never matches', detail: 'CASE col WHEN NULL tests col = NULL (which is UNKNOWN). Use searched CASE WHEN col IS NULL instead.' }
      ],
      keyTakeaway: 'CASE evaluates top-to-bottom and stops at the first true WHEN; use searched CASE for NULLs and ranges.',
      quiz: {
        q: 'What does a CASE expression return if no WHEN branch matches and there is no ELSE clause?',
        options: ['0', 'Empty string', 'NULL', 'An error'],
        answerIdx: 2,
        explain: 'Without an ELSE clause, an unmatched CASE expression evaluates to NULL.'
      }
    },
    {
      id: 'string-funcs',
      section: 'functions',
      level: 'Beginner',
      title: 'String Functions & Concatenation',
      summary: 'Formatting labels, extracting substrings, trimming whitespace, and replacing text.',
      explanation: [
        'SQL provides built-in text functions for cleaning and formatting: UPPER(s), LOWER(s), TRIM(s), LENGTH(s), REPLACE(s, old, new), SUBSTR(s, start, len), and INSTR(s, sub).',
        'In ANSI SQL and SQLite, string concatenation uses || (e.g., OBJ_CODE || \' — \' || OBJ_DESC). (SQL Server uses +, MySQL uses CONCAT()).',
        'Remember that SQL SUBSTR is 1-indexed (the first character is position 1, not 0!).'
      ],
      syntax: `SELECT UPPER(TRIM(col)) AS clean_upper,\n       SUBSTR(col, 1, 4) AS prefix,\n       col1 || ' - ' || col2 AS combined\nFROM table_name;`,
      exampleTitle: 'Format equipment display labels and extract prefix codes',
      sql: `SELECT OBJ_CODE,\n       OBJ_CODE || ' · ' || UPPER(OBJ_DESC) AS formatted_label,\n       LENGTH(OBJ_DESC) AS desc_len,\n       SUBSTR(OBJ_CODE, 1, 3) AS code_prefix\nFROM R5OBJECTS\nLIMIT 8;`,
      pitfalls: [
        { title: 'Assuming 0-based indexing in SUBSTR', detail: 'SQL SUBSTR(str, 1, 3) starts at character 1. Passing 0 can shift your expected length by 1.' },
        { title: 'Concatenating NULL with || turns the whole string NULL', detail: "In SQLite and PostgreSQL, 'A' || NULL is NULL. Wrap nullable columns in COALESCE(col, '')." }
      ],
      keyTakeaway: 'SQL string indexing is 1-based, and || propagates NULL unless wrapped in COALESCE.',
      quiz: {
        q: 'In SQL, what does SUBSTR(\'PUMP-101\', 1, 4) return?',
        options: ['UMP-', 'PUMP', 'PUMP-', 'UMP'],
        answerIdx: 1,
        explain: 'SQL SUBSTR is 1-based: starting at position 1 for 4 characters yields \'PUMP\'.'
      }
    },
    {
      id: 'math-cast',
      section: 'functions',
      level: 'Intermediate',
      title: 'Numeric Functions & Type Casting',
      summary: 'Avoiding the integer division trap with CAST, ROUND, ABS, and floating-point literals.',
      explanation: [
        'A classic SQL gotcha (in SQLite, SQL Server, and PostgreSQL): dividing two integers performs INTEGER division, truncating the decimal! For example, 5 / 2 returns 2, not 2.5.',
        'To get decimal division, multiply by 1.0 (e.g., 1.0 * num / denom) or explicitly convert with CAST(num AS REAL).',
        'Use ROUND(x, 2) for display precision and ABS(x) for absolute differences.'
      ],
      syntax: `SELECT ROUND(CAST(numerator AS REAL) / NULLIF(denominator, 0), 2) AS ratio\nFROM table_name;`,
      exampleTitle: 'Compute actual-to-estimated hour ratio per activity safely',
      sql: `SELECT a.ACT_EVENT, a.ACT_ACT, a.ACT_EST,\n       COALESCE(SUM(b.BOO_HOURS), 0) AS actual_hrs,\n       ROUND(1.0 * COALESCE(SUM(b.BOO_HOURS), 0) / NULLIF(a.ACT_EST, 0), 2) AS ratio\nFROM R5ACTIVITIES a\nLEFT JOIN R5BOOKEDHOURS b ON a.ACT_EVENT = b.BOO_EVENT AND a.ACT_ACT = b.BOO_ACT\nGROUP BY a.ACT_EVENT, a.ACT_ACT, a.ACT_EST\nLIMIT 10;`,
      pitfalls: [
        { title: 'Integer division silently truncating percentages to 0', detail: 'COUNT(pm) / COUNT(*) is always 0 when pm < total! Always multiply by 1.0 or CAST to REAL/DECIMAL first.' }
      ],
      keyTakeaway: 'Multiply by 1.0 or CAST AS REAL before dividing integers, and guard the denominator with NULLIF(d, 0).',
      quiz: {
        q: 'What does SELECT 3 / 4 return in SQLite?',
        options: ['0.75', '1', '0', '0.7'],
        answerIdx: 2,
        explain: 'Both 3 and 4 are integers, so integer division truncates 0.75 to 0.'
      }
    },
    {
      id: 'date-time',
      section: 'functions',
      level: 'Intermediate',
      title: 'Date & Time Functions',
      summary: 'Extracting year/month buckets with STRFTIME and computing date differences.',
      explanation: [
        'ISO-8601 strings (\'YYYY-MM-DD\' or \'YYYY-MM-DD HH:MM:SS\') sort chronologically and work cleanly across all SQL engines.',
        'In SQLite, DATE(x), DATETIME(x), STRFTIME(\'%Y-%m\', x), and JULIANDAY(x) handle date extraction and arithmetic (e.g., JULIANDAY(d2) - JULIANDAY(d1) gives days elapsed).',
        'For grouping by month, STRFTIME(\'%Y-%m\', REA_DATE) produces clean \'2026-03\' buckets.'
      ],
      syntax: `SELECT STRFTIME('%Y-%m', date_col) AS month_bucket,\n       COUNT(*) AS readings\nFROM table_name\nGROUP BY STRFTIME('%Y-%m', date_col)\nORDER BY month_bucket;`,
      exampleTitle: 'Group meter readings by month using STRFTIME',
      sql: `SELECT STRFTIME('%Y-%m', REA_DATE) AS reading_month,\n       COUNT(*) AS reading_count,\n       MIN(REA_READING) AS min_val,\n       MAX(REA_READING) AS max_val\nFROM R5READINGS\nGROUP BY STRFTIME('%Y-%m', REA_DATE)\nORDER BY reading_month;`,
      pitfalls: [
        { title: 'Wrapping indexed date columns in functions inside WHERE', detail: "WHERE STRFTIME('%Y', dt) = '2026' prevents index usage. Prefer a sargable range: WHERE dt >= '2026-01-01' AND dt < '2027-01-01'." }
      ],
      keyTakeaway: 'Store dates in ISO-8601 format and prefer half-open >= / < ranges in WHERE over function calls.',
      quiz: {
        q: 'Which WHERE predicate is index-friendly (SARGable) for finding all 2026 records?',
        options: [
          "WHERE STRFTIME('%Y', dt) = '2026'",
          "WHERE dt LIKE '2026%'",
          "WHERE dt >= '2026-01-01' AND dt < '2027-01-01'",
          "WHERE SUBSTR(dt, 1, 4) = '2026'"
        ],
        answerIdx: 2,
        explain: 'Comparing the raw column against half-open >= and < bounds lets the engine use a B-tree index range scan.'
      }
    },

    // ── SECTION 6: WINDOW FUNCTIONS ─────────────────────────────────────────
    {
      id: 'window-basics',
      section: 'windows',
      level: 'Advanced',
      title: 'Window Functions (OVER & PARTITION BY)',
      summary: 'Computing group aggregates alongside individual detail rows without collapsing the table.',
      explanation: [
        'Unlike GROUP BY (which collapses multiple rows into one summary row), a Window Function computes an aggregate across a "window" of related rows and attaches the result to EACH detail row.',
        'The OVER (...) clause turns any aggregate (SUM, COUNT, AVG, MIN, MAX) into a window function. OVER () uses the entire result set; OVER (PARTITION BY col) resets the calculation per group.',
        'This lets you show both a work order’s booked cost AND its percentage of that work order’s total cost in a single query!'
      ],
      syntax: `SELECT col1, metric,\n       SUM(metric) OVER (PARTITION BY col1) AS group_total,\n       ROUND(100.0 * metric / SUM(metric) OVER (PARTITION BY col1), 1) AS pct_of_group\nFROM table_name;`,
      exampleTitle: 'Each booked labor entry alongside its work order total cost',
      sql: `SELECT BOO_CODE, BOO_EVENT, BOO_TRADE, BOO_COST,\n       SUM(BOO_COST) OVER (PARTITION BY BOO_EVENT) AS event_total_cost,\n       ROUND(100.0 * BOO_COST / NULLIF(SUM(BOO_COST) OVER (PARTITION BY BOO_EVENT), 0), 1) AS pct_of_wo\nFROM R5BOOKEDHOURS\nORDER BY BOO_EVENT, BOO_CODE\nLIMIT 12;`,
      pitfalls: [
        { title: 'Using a window function inside WHERE', detail: 'Window functions execute at step 6 (after SELECT/GROUP BY, before ORDER BY). Wrap the query in a CTE if you need to filter on a window result.' }
      ],
      keyTakeaway: 'GROUP BY collapses rows; OVER (PARTITION BY ...) keeps every row and adds group context.',
      quiz: {
        q: 'What does SUM(BOO_COST) OVER () (with empty parentheses) compute?',
        options: ['A running total', 'The grand total across all rows in the result set', 'A syntax error', 'Sum per primary key'],
        answerIdx: 1,
        explain: 'An empty OVER () defines a single window spanning the entire query result.'
      }
    },
    {
      id: 'window-ranking',
      section: 'windows',
      level: 'Advanced',
      title: 'Ranking (ROW_NUMBER, RANK, DENSE_RANK, NTILE)',
      summary: 'Solving Top-N-per-group problems (latest reading per meter, top costliest WO per asset).',
      explanation: [
        'Ranking window functions assign an integer rank within each partition sorted by ORDER BY:',
        '• ROW_NUMBER(): strictly unique 1, 2, 3, 4 (breaks ties arbitrarily unless tie-breaker is added).',
        '• RANK(): ties get the same rank and leave gaps (1, 2, 2, 4).',
        '• DENSE_RANK(): ties get the same rank with NO gaps (1, 2, 2, 3).',
        '• NTILE(n): splits rows into n roughly equal buckets (e.g., quartiles with NTILE(4)).'
      ],
      syntax: `WITH ranked AS (\n  SELECT *, ROW_NUMBER() OVER (PARTITION BY grp ORDER BY sort_col DESC) AS rn\n  FROM table_name\n)\nSELECT * FROM ranked WHERE rn = 1;`,
      exampleTitle: 'Find the most recent reading for each meter using ROW_NUMBER()',
      sql: `WITH ranked AS (\n  SELECT REA_METER, REA_OBJECT, REA_DATE, REA_READING,\n         ROW_NUMBER() OVER (PARTITION BY REA_METER ORDER BY REA_DATE DESC, REA_CODE DESC) AS rn\n  FROM R5READINGS\n)\nSELECT REA_METER, REA_OBJECT, REA_DATE, REA_READING\nFROM ranked\nWHERE rn = 1\nORDER BY REA_METER;`,
      pitfalls: [
        { title: 'Filtering WHERE rn = 1 in the same SELECT', detail: 'You cannot filter on ROW_NUMBER() in WHERE. Put the window query in a CTE and filter rn = 1 in the outer SELECT.' }
      ],
      keyTakeaway: 'CTE + ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...) + WHERE rn = 1 is the universal Top-N-per-group pattern.',
      quiz: {
        q: 'For values [100, 90, 90, 80], what ranks does DENSE_RANK() assign?',
        options: ['1, 2, 3, 4', '1, 2, 2, 4', '1, 2, 2, 3', '1, 1, 2, 3'],
        answerIdx: 2,
        explain: 'DENSE_RANK assigns equal values the same rank without skipping the next rank number.'
      }
    },
    {
      id: 'window-offset',
      section: 'windows',
      level: 'Advanced',
      title: 'Offset & Frame Functions (LAG, LEAD & Running Totals)',
      summary: 'Comparing consecutive rows (meter deltas) and computing cumulative sums with ROWS BETWEEN.',
      explanation: [
        'LAG(col, offset, default) looks backward by `offset` rows within the partition; LEAD(col, offset, default) looks forward.',
        'In EAM, LAG(REA_READING) OVER (PARTITION BY REA_METER ORDER BY REA_DATE) lets you compute the exact meter delta between consecutive readings without a slow self-join.',
        'When you add ORDER BY inside SUM(...) OVER (...), SQL computes a running total! Add ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW for explicit row-by-row framing (especially when duplicate sort keys exist).'
      ],
      syntax: `SELECT REA_METER, REA_DATE, REA_READING,\n       REA_READING - LAG(REA_READING) OVER (PARTITION BY REA_METER ORDER BY REA_DATE) AS delta\nFROM R5READINGS;`,
      exampleTitle: 'Compute meter reading delta from previous reading per meter',
      sql: `SELECT REA_METER, REA_DATE, REA_READING,\n       LAG(REA_READING) OVER (PARTITION BY REA_METER ORDER BY REA_DATE, REA_CODE) AS prev_reading,\n       REA_READING - LAG(REA_READING) OVER (PARTITION BY REA_METER ORDER BY REA_DATE, REA_CODE) AS reading_delta\nFROM R5READINGS\nORDER BY REA_METER, REA_DATE\nLIMIT 15;`,
      pitfalls: [
        { title: 'Omitting PARTITION BY in LAG()', detail: 'Without PARTITION BY REA_METER, the first reading of Meter B subtracts the last reading of Meter A!' }
      ],
      keyTakeaway: 'Always PARTITION BY the entity key in LAG/LEAD so consecutive-row math never crosses between different assets or meters.',
      quiz: {
        q: 'What does LAG(col) return for the very first row in a partition when no default is given?',
        options: ['0', 'The last row of the previous partition', 'NULL', 'An error'],
        answerIdx: 2,
        explain: 'When there is no preceding row in the partition, LAG returns NULL (or the optional 3rd argument if provided).'
      }
    },

    // ── SECTION 7: DDL, INDEXES & PERFORMANCE ───────────────────────────────
    {
      id: 'ddl-constraints',
      section: 'internals',
      level: 'Intermediate',
      title: 'DDL & Integrity Constraints',
      summary: 'How tables, PRIMARY KEY, FOREIGN KEY, UNIQUE, NOT NULL, and CHECK enforce data quality.',
      explanation: [
        'DDL (Data Definition Language) defines database structure: CREATE TABLE, ALTER TABLE, DROP TABLE, and CREATE VIEW.',
        'Constraints enforce business rules at the storage layer: NOT NULL forbids missing values, UNIQUE forbids duplicates, PRIMARY KEY combines NOT NULL + UNIQUE, FOREIGN KEY enforces referential integrity to a parent table, and CHECK validates custom predicates (e.g., CHECK (STO_QTY >= 0)).',
        'Note: EAM Academy’s SQL Labs run in read-only mode, so DDL/DML statements are blocked in the live runner — focus on reading existing schema definitions in the Database Dictionary.'
      ],
      syntax: `CREATE TABLE R5STORES (\n  STR_CODE TEXT NOT NULL,\n  STR_ORG  TEXT NOT NULL,\n  STR_DESC TEXT,\n  PRIMARY KEY (STR_CODE, STR_ORG)\n);`,
      exampleTitle: 'Inspect SQLite table schema metadata via sqlite_master (read-only)',
      sql: `SELECT name, type\nFROM sqlite_master\nWHERE type IN ('table', 'index')\nORDER BY type, name\nLIMIT 15;`,
      pitfalls: [
        { title: 'Dropping or altering tables without checking dependent views/triggers', detail: 'In EAM, custom triggers and stored procedures depend on column names; renaming a column can break downstream integrations.' }
      ],
      keyTakeaway: 'Constraints are your last line of defense for data integrity — composite primary keys define the exact grain of each table.',
      quiz: {
        q: 'Which two constraints are implied by a PRIMARY KEY?',
        options: ['CHECK and DEFAULT', 'NOT NULL and UNIQUE', 'FOREIGN KEY and INDEX', 'AUTO_INCREMENT and TEXT'],
        answerIdx: 1,
        explain: 'A PRIMARY KEY uniquely identifies every row (UNIQUE) and cannot be missing (NOT NULL).'
      }
    },
    {
      id: 'views-indexes',
      section: 'internals',
      level: 'Advanced',
      title: 'Views, Indexes & EXPLAIN QUERY PLAN',
      summary: 'How B-tree indexes speed up lookups and how to read query execution plans.',
      explanation: [
        'A View is a saved SELECT query stored in the database catalog. Views simplify complex joins for downstream reports, though standard views still execute the underlying query each time they are read.',
        'A B-tree Index is a sorted lookup structure on one or more columns. With a composite index on (EVT_OBJECT, EVT_STATUS), queries filtering by EVT_OBJECT alone OR (EVT_OBJECT AND EVT_STATUS) are fast — but filtering by EVT_STATUS alone cannot use the index efficiently (leftmost prefix rule).',
        'Prefix any SELECT with EXPLAIN QUERY PLAN in SQLite to see whether the engine uses SEARCH (index) or SCAN (full table scan).'
      ],
      syntax: `EXPLAIN QUERY PLAN\nSELECT EVT_CODE, EVT_STATUS\nFROM R5EVENTS\nWHERE EVT_OBJECT = 'PUMP-01';`,
      exampleTitle: 'Inspect the query plan for a join between R5EVENTS and R5OBJECTS',
      sql: `EXPLAIN QUERY PLAN\nSELECT e.EVT_CODE, o.OBJ_DESC\nFROM R5EVENTS e\nJOIN R5OBJECTS o ON e.EVT_OBJECT = o.OBJ_CODE AND e.EVT_OBJECT_ORG = o.OBJ_ORG\nWHERE e.EVT_TYPE = 'JOB';`,
      pitfalls: [
        { title: 'Over-indexing write-heavy tables', detail: 'Every index speeds up SELECTs but slows down INSERT/UPDATE/DELETE because every index must be updated too.' }
      ],
      keyTakeaway: 'Use EXPLAIN QUERY PLAN to verify index usage, and remember composite indexes follow the leftmost-prefix rule.',
      quiz: {
        q: 'Given an index on (A, B, C), which WHERE clause CANNOT use the index efficiently via leftmost prefix?',
        options: ['WHERE A = 1', 'WHERE A = 1 AND B = 2', 'WHERE B = 2 AND C = 3', 'WHERE A = 1 AND B = 2 AND C = 3'],
        answerIdx: 2,
        explain: 'B-tree composite indexes are sorted by A first; skipping A means the engine cannot jump straight to B.'
      }
    },
    {
      id: 'performance',
      section: 'internals',
      level: 'Advanced',
      title: 'SQL Performance & EAM Anti-Patterns',
      summary: 'Ten practical rules for writing fast, accurate production queries on large EAM databases.',
      explanation: [
        '1. Never wrap indexed columns in functions in WHERE (use date >= X AND date < Y instead of YEAR(date) = 2026).',
        '2. Avoid SELECT * in production reports — fetch only needed columns to allow covering-index scans and reduce network/memory overhead.',
        '3. Pre-aggregate 1:N child tables in CTEs before joining them together; never rely on DISTINCT to fix a fan-out join.',
        '4. Prefer EXISTS / NOT EXISTS over IN / NOT IN for correlated existence checks, and prefer UNION ALL over UNION when sets don’t need deduplication.'
      ],
      syntax: `-- SARGable, explicit-column, pre-aggregated pattern\nWITH agg AS (\n  SELECT BOO_EVENT, SUM(BOO_COST) AS cost\n  FROM R5BOOKEDHOURS\n  GROUP BY BOO_EVENT\n)\nSELECT e.EVT_CODE, e.EVT_OBJECT, COALESCE(a.cost, 0) AS labor_cost\nFROM R5EVENTS e\nLEFT JOIN agg a ON e.EVT_CODE = a.BOO_EVENT\nWHERE e.EVT_TYPE = 'JOB';`,
      exampleTitle: 'Clean, SARGable, grain-safe EAM work order cost summary',
      sql: `WITH labor AS (\n  SELECT BOO_EVENT, SUM(BOO_HOURS) AS hrs, SUM(BOO_COST) AS cost\n  FROM R5BOOKEDHOURS\n  GROUP BY BOO_EVENT\n)\nSELECT e.EVT_CODE, o.OBJ_DESC, e.EVT_TYPE,\n       COALESCE(l.hrs, 0) AS labor_hrs,\n       ROUND(COALESCE(l.cost, 0), 2) AS labor_cost\nFROM R5EVENTS e\nJOIN R5OBJECTS o ON e.EVT_OBJECT = o.OBJ_CODE AND e.EVT_OBJECT_ORG = o.OBJ_ORG\nLEFT JOIN labor l ON e.EVT_CODE = l.BOO_EVENT\nORDER BY labor_cost DESC, e.EVT_CODE\nLIMIT 10;`,
      pitfalls: [
        { title: 'Leading wildcards (%code%) on million-row tables', detail: "LIKE '%PUMP%' forces a full scan. Whenever possible, filter by org/status/date first or use a prefix pattern." }
      ],
      keyTakeaway: 'Correctness (grain) comes first; SARGable predicates, pre-aggregated CTEs, and explicit columns make it fast.',
      quiz: {
        q: 'Which is the best way to combine labor hours and material costs per work order without inflating totals?',
        options: [
          'Join R5EVENTS, R5BOOKEDHOURS, and R5ISSUES directly, then use SELECT DISTINCT',
          'Pre-aggregate R5BOOKEDHOURS and R5ISSUES in separate CTEs, then LEFT JOIN both to R5EVENTS',
          'Use CROSS JOIN',
          'Put SUM() in the WHERE clause'
        ],
        answerIdx: 1,
        explain: 'Pre-aggregating each 1:N child table to the work-order grain before joining prevents Cartesian fan-out.'
      }
    }
  ]
};

// Guided lessons have stable destinations independent of the legacy certificate track.
const tutorialGuides = [
  {
    id: 'maintenance-log', level: 'Beginner', minutes: 5,
    title: 'From a maintenance log to a database',
    outcome: 'Find one work order in a stored log using its number.',
    context: 'When a technician writes “101, pump, open,” those recorded facts are data. A database keeps organized collections of facts. An engine is the software that reads them. SQL is the language we use to ask the engine a question. Here the question is: which asset is on work order 101?',
    inputs: [['Two entries from the work log', ['EVT_CODE','EVT_OBJECT'], [[101,'PUMP-001'],[102,'MOTOR-001']]]],
    prediction: 'Follow entry 101 across the log. Which asset will appear?',
    sql: 'SELECT EVT_OBJECT\nFROM R5EVENTS\nWHERE EVT_CODE = 101',
    lines: ['SELECT asks for the asset code.', 'FROM names the stored work log.', 'WHERE keeps the entry numbered 101.'],
    expected: [['EVT_OBJECT'],[['PUMP-001']]],
    mistake: 'Selecting EVT_CODE prints 101. To identify the asset, request EVT_OBJECT.',
    practice: 'Find the asset on work order 102. Return the EVT_OBJECT column.',
    hint: 'Change the number after the equals sign.',
    solution: 'SELECT EVT_OBJECT FROM R5EVENTS WHERE EVT_CODE = 102',
    answer: [['EVT_OBJECT'],[['MOTOR-001']]],
    question: 'Which part reads the stored log and carries out your request?', choices: ['The asset code','The database engine'], correct: 1
  },
  {
    id: 'first-select', level: 'Beginner', minutes: 8,
    title: 'What is a table, and how do I read my first SELECT result?',
    outcome: 'Return two columns and explain what one result row represents.',
    context: 'Imagine two equipment labels on a shelf. A table arranges their facts into rows and columns. Each row below describes one asset at PLANT01. A column holds one kind of fact, such as its description. A query asks for data. Its result is the table you get back.',
    inputs: [['Equipment labels', ['OBJ_CODE', 'OBJ_ORG', 'OBJ_DESC'], [['PUMP-001','PLANT01','Cooling water pump'],['MOTOR-001','PLANT01','Drive motor']]]],
    prediction: 'If you request code and description, how many columns survive? Which equipment code sorts first?',
    sql: "SELECT OBJ_CODE, OBJ_DESC\nFROM R5OBJECTS\nWHERE OBJ_ORG = 'PLANT01'\n  AND OBJ_CODE IN ('MOTOR-001', 'PUMP-001')\nORDER BY OBJ_CODE",
    lines: ['SELECT chooses the two output columns, in display order.', 'FROM names the equipment table.', 'WHERE and AND limit this full training database to the two labels on our shelf.', 'ORDER BY moves the motor above the pump. Each description travels with its code.'],
    expected: [['OBJ_CODE','OBJ_DESC'],[['MOTOR-001','Drive motor'],['PUMP-001','Cooling water pump']]],
    mistake: "Writing 'OBJ_CODE' with single quotes repeats the literal text OBJ_CODE in every row. Remove the quotes to read each asset’s code.",
    practice: 'Return descriptions first and codes second for these two assets, sorted by code.',
    hint: 'Change the order of the names after SELECT. Keep the filter and sort.',
    solution: "SELECT OBJ_DESC, OBJ_CODE FROM R5OBJECTS WHERE OBJ_ORG = 'PLANT01' AND OBJ_CODE IN ('MOTOR-001','PUMP-001') ORDER BY OBJ_CODE",
    answer: [['OBJ_DESC','OBJ_CODE'],[['Drive motor','MOTOR-001'],['Cooling water pump','PUMP-001']]],
    question: 'What happened to the organization column?', choices: ['It was removed from the database.', 'It remains in the table and was omitted from the result.'], correct: 1
  },
  {
    id: 'row-grain', level: 'Beginner', minutes: 7,
    title: 'What does one row represent?',
    outcome: 'Identify two distinct tasks recorded under one work order.',
    context: 'A job card can list several tasks. The grain of a table tells you what one row describes. Here each row describes one activity on a work order. Read the order number and activity number together to identify the task.',
    inputs: [['Activity excerpt', ['ACT_EVENT','ACT_ACT','ACT_TRADE'], [[101,10,'MECHANICAL'],[101,20,'ELECTRICAL']]]],
    prediction: 'How many tasks belong to 101? How many work orders do those tasks describe?',
    sql: 'SELECT ACT_EVENT, ACT_ACT\nFROM R5ACTIVITIES\nWHERE ACT_EVENT = 101\nORDER BY ACT_ACT',
    lines: ['Request both identifying numbers.', 'Read the activity list.', 'Keep tasks on order 101.', 'List them by activity number.'],
    expected: [['ACT_EVENT','ACT_ACT'],[[101,10],[101,20]]],
    mistake: 'Counting these rows as two work orders counts the same job twice. Count them as tasks.',
    practice: 'For order 101 return ACT_ACT and ACT_TRADE, in activity-number order.',
    hint: 'Keep the same clauses and replace the two selected names.',
    solution: 'SELECT ACT_ACT, ACT_TRADE FROM R5ACTIVITIES WHERE ACT_EVENT = 101 ORDER BY ACT_ACT',
    answer: [['ACT_ACT','ACT_TRADE'],[[10,'MECHANICAL'],[20,'ELECTRICAL']]],
    question: 'What does the second row represent?', choices: ['Another task on order 101','A second work order'], correct: 0
  },
  {
    id: 'query-parts', level: 'Beginner', minutes: 6,
    title: 'Read a query from its parts',
    outcome: 'Predict which record a filter keeps and which value the query displays.',
    context: 'Imagine pointing at a line on a job sheet, then reading its status aloud. SQL lets you use one column to find a line and another to answer the question.',
    inputs: [['Work-order excerpt',['EVT_CODE','EVT_STATUS'],[[101,'Open'],[102,'Closed']]]],
    prediction: 'Which line survives the test for order 102? Which word will you see?',
    sql: 'SELECT EVT_STATUS\nFROM R5EVENTS\nWHERE EVT_CODE = 102',
    lines: ['SELECT specifies what to display.', 'FROM supplies the job sheet.', 'WHERE tests each order number. Only 102 contributes its status.'],
    expected: [['EVT_STATUS'],[['Closed']]],
    mistake: 'Filtering EVT_STATUS = 102 compares the status with an order number and finds no match. Apply the test to EVT_CODE.',
    practice: 'Return the status of order 101 using its number.',
    hint: 'Keep the output column. Change the filter value.',
    solution: 'SELECT EVT_STATUS FROM R5EVENTS WHERE EVT_CODE = 101',
    answer: [['EVT_STATUS'],[['Open']]],
    question: 'Which clause chooses the source table?', choices: ['WHERE','FROM','SELECT'], correct: 1
  },
  {
    id: 'result-headings', level: 'Beginner', minutes: 6,
    title: 'Choose columns and name the result',
    outcome: 'Give two result columns readable headings in the requested order.',
    context: 'A planner wants a short job slip with headings anyone can read. An alias is a temporary name for a column in a result. AS introduces that name.',
    inputs: [['Job slip source',['EVT_CODE','EVT_OBJECT'],[[101,'PUMP-001']]]],
    prediction: 'Which value will sit under asset? What will the second heading say?',
    sql: 'SELECT EVT_OBJECT AS asset, EVT_CODE AS work_order\nFROM R5EVENTS\nWHERE EVT_CODE = 101',
    lines: ['Place the asset first and label the number work_order.', 'Read the work-order table.', 'Print the slip for order 101.'],
    expected: [['asset','work_order'],[['PUMP-001',101]]],
    mistake: 'Swapping the aliases labels the pump code as a work order. Keep each alias immediately after its source.',
    practice: 'For order 102, return its number as work_order first and its asset code as asset second.',
    hint: 'Move each expression together with its AS label.',
    solution: 'SELECT EVT_CODE AS work_order, EVT_OBJECT AS asset FROM R5EVENTS WHERE EVT_CODE = 102',
    answer: [['work_order','asset'],[[102,'MOTOR-001']]],
    question: 'What heading will a later SELECT EVT_CODE use without an alias?', choices: ['work_order','EVT_CODE'], correct: 1
  },
  {
    id: 'empty-result', level: 'Beginner', minutes: 6,
    title: 'When a result is empty',
    outcome: 'Diagnose an empty result by testing one filter at a time.',
    context: 'A planner looks for a closed job slip. An empty result still has column headings: the engine understood the request and found zero matching rows.',
    inputs: [['Job status excerpt',['EVT_CODE','EVT_STATUS'],[[101,'Open'],[102,'Closed']]]],
    prediction: 'Order 101 exists. Will its row pass both tests?',
    sql: "SELECT EVT_CODE\nFROM R5EVENTS\nWHERE EVT_CODE = 101 AND EVT_STATUS = 'Closed'",
    lines: ['Request the order number.', 'Read the work log.', 'AND requires both tests to pass. The number matches, but the status is Open.'],
    expected: [['EVT_CODE'],[]],
    mistake: 'An empty result can look like a missing order. Remove the status condition and inspect the stored status before concluding the order is missing.',
    practice: 'Check order 101 using its number alone. Return EVT_CODE and EVT_STATUS to explain the empty result.',
    hint: 'Display both columns and keep only the number test.',
    solution: 'SELECT EVT_CODE, EVT_STATUS FROM R5EVENTS WHERE EVT_CODE = 101',
    answer: [['EVT_CODE','EVT_STATUS'],[[101,'Open']]],
    question: 'What did the original result establish?', choices: ['No row met both conditions','Order 101 is missing'], correct: 0
  },
  {
    "id": "primary-key",
    "level": "Beginner",
    "module": "Relational design",
    "minutes": 8,
    "title": "Which number identifies the job?",
    "outcome": "Retrieve one work order using its declared primary key.",
    "context": "Two visits to the same pump need separate job cards. A primary key identifies one record. In the synthetic database R5EVENTS declares EVT_CODE as its primary key.",
    "inputs": [
      [
        "Pump job cards",
        [
          "EVT_CODE",
          "EVT_OBJECT",
          "EVT_STATUS"
        ],
        [
          [
            101,
            "PUMP-001",
            "Open"
          ],
          [
            104,
            "PUMP-001",
            "Closed"
          ]
        ]
      ]
    ],
    "prediction": "Would the pump code alone tell you which card is open?",
    "sql": "SELECT EVT_CODE, EVT_STATUS\nFROM R5EVENTS\nWHERE EVT_CODE = 104",
    "lines": [
      "Request the job number and status.",
      "Read work orders.",
      "Keep the card numbered 104."
    ],
    "expected": [
      [
        "EVT_CODE",
        "EVT_STATUS"
      ],
      [
        [
          104,
          "Closed"
        ]
      ]
    ],
    "mistake": "Filtering by the pump code finds two jobs. Use the job number printed on the card.",
    "practice": "Look up job 101. Return its number and asset code in that order.",
    "hint": "Select EVT_CODE and EVT_OBJECT.",
    "solution": "SELECT EVT_CODE, EVT_OBJECT FROM R5EVENTS WHERE EVT_CODE = 101",
    "answer": [
      [
        "EVT_CODE",
        "EVT_OBJECT"
      ],
      [
        [
          101,
          "PUMP-001"
        ]
      ]
    ],
    "question": "Which value can recur across job cards?",
    "choices": [
      "The primary key",
      "The asset code"
    ],
    "correct": 1
  },
  {
    "id": "composite-key",
    "level": "Beginner",
    "module": "Relational design",
    "minutes": 8,
    "title": "When one number identifies several tasks",
    "outcome": "Retrieve a single activity using its two-part primary key.",
    "context": "Two job cards can each have a task numbered 10. A composite key identifies one record by combining columns. R5ACTIVITIES declares the order number and activity number together as its primary key.",
    "inputs": [
      [
        "Task cards",
        [
          "ACT_EVENT",
          "ACT_ACT",
          "ACT_TRADE"
        ],
        [
          [
            101,
            10,
            "MECHANICAL"
          ],
          [
            102,
            10,
            "ELECTRICAL"
          ]
        ]
      ]
    ],
    "prediction": "Which trade do you expect for task 10 on order 102?",
    "sql": "SELECT ACT_TRADE\nFROM R5ACTIVITIES\nWHERE ACT_EVENT = 102 AND ACT_ACT = 10",
    "lines": [
      "Show the trade.",
      "Read task cards.",
      "Keep only the card matching both numbers."
    ],
    "expected": [
      [
        "ACT_TRADE"
      ],
      [
        [
          "ELECTRICAL"
        ]
      ]
    ],
    "mistake": "Testing only ACT_ACT = 10 also picks tasks from other jobs.",
    "practice": "For task 10 on order 101 return its trade and estimated hours (ACT_EST).",
    "hint": "Use both parts of the key in WHERE.",
    "solution": "SELECT ACT_TRADE, ACT_EST FROM R5ACTIVITIES WHERE ACT_EVENT = 101 AND ACT_ACT = 10",
    "answer": [
      [
        "ACT_TRADE",
        "ACT_EST"
      ],
      [
        [
          "MECHANICAL",
          2.0
        ]
      ]
    ],
    "question": "Which pair identifies a task?",
    "choices": [
      "Order and activity",
      "Activity and trade"
    ],
    "correct": 0
  },
  {
    "id": "foreign-key",
    "level": "Beginner",
    "module": "Relational design",
    "minutes": 8,
    "title": "Follow a declared relationship",
    "outcome": "Follow an activity’s declared foreign key to its parent work order.",
    "context": "A foreign key names a reference from one table to a key in another. The synthetic schema declares that ACT_EVENT refers to EVT_CODE. JOIN puts matching records side by side. ON states which values must match.",
    "inputs": [
      [
        "Activity on the job card",
        [
          "ACT_EVENT",
          "ACT_ACT"
        ],
        [
          [
            101,
            20
          ]
        ]
      ]
    ],
    "prediction": "Which job number must supply the status for this activity?",
    "sql": "SELECT ACT_ACT, EVT_STATUS\nFROM R5ACTIVITIES JOIN R5EVENTS ON ACT_EVENT = EVT_CODE\nWHERE ACT_EVENT = 101 AND ACT_ACT = 20",
    "lines": [
      "Show the task number and parent status.",
      "Match each task to its job by the declared relationship.",
      "Keep task 20 on order 101."
    ],
    "expected": [
      [
        "ACT_ACT",
        "EVT_STATUS"
      ],
      [
        [
          20,
          "Open"
        ]
      ]
    ],
    "mistake": "Matching ACT_ACT to EVT_CODE compares a task number with a job number. The example loses its row.",
    "practice": "For activity 10 on order 102 return ACT_ACT and EVT_STATUS.",
    "hint": "Change both filter values and keep the join.",
    "solution": "SELECT ACT_ACT, EVT_STATUS FROM R5ACTIVITIES JOIN R5EVENTS ON ACT_EVENT = EVT_CODE WHERE ACT_EVENT = 102 AND ACT_ACT = 10",
    "answer": [
      [
        "ACT_ACT",
        "EVT_STATUS"
      ],
      [
        [
          10,
          "Closed"
        ]
      ]
    ],
    "question": "What establishes that this relationship is declared?",
    "choices": [
      "One result matched",
      "The schema defines the foreign key"
    ],
    "correct": 1
  },
  {
    id: 'constraint-checks', module: 'Relational design', level: 'Beginner', minutes: 8,
    title: 'Which rule would a duplicate job break?',
    outcome: 'Check proposed job numbers against the existing primary key before an import.',
    context: 'A constraint is a rule the database enforces. A second job with the same primary key would break the uniqueness rule. This read-only preview checks proposed job numbers against stored jobs. VALUES makes a small list for this query only.',
    inputs: [['Proposed job numbers', ['code'], [[101],[106]]]],
    prediction: 'The synthetic work log contains jobs 101 through 105. Which proposed number is already taken?',
    sql: 'WITH proposed(code) AS (VALUES (101), (106))\nSELECT code FROM proposed\nJOIN R5EVENTS ON code = EVT_CODE\nORDER BY code',
    lines: ['Name the proposed list and its single column.', 'Request each proposed number.', 'Keep the numbers already found in the job log.', 'Show collisions in numeric order.'],
    expected: [['code'],[[101]]],
    mistake: 'A number absent from the output passed only this collision check. A full import must also check for repeated numbers within the incoming batch.',
    practice: 'Preview proposed numbers 102, 105 and 107. Return existing numbers as code in ascending order.',
    hint: 'Replace the VALUES list. Keep the match against EVT_CODE.',
    solution: 'WITH proposed(code) AS (VALUES (102), (105), (107)) SELECT code FROM proposed JOIN R5EVENTS ON code = EVT_CODE ORDER BY code',
    answer: [['code'],[[102],[105]]],
    question: 'Which constraint rules out a second stored job numbered 102?', choices: ['The primary key on EVT_CODE','A sort on EVT_CODE'], correct: 0
  },
  {
    "id": "relationship-cardinality",
    "level": "Beginner",
    "module": "Relational design",
    "minutes": 8,
    "title": "Can a job have zero, one, or many tasks?",
    "outcome": "Count tasks per work order while retaining orders with zero tasks.",
    "context": "Cardinality describes how many records can be related. Picture a job card with a list of tasks underneath it. A left join keeps the job card even when that list is empty.",
    "inputs": [
      [
        "Tasks for jobs 101 through 103",
        [
          "ACT_EVENT",
          "ACT_ACT"
        ],
        [
          [
            101,
            10
          ],
          [
            101,
            20
          ],
          [
            102,
            10
          ]
        ]
      ]
    ],
    "prediction": "How many rows should a three-job summary contain? What count belongs beside 103?",
    "sql": "SELECT EVT_CODE, COUNT(ACT_ACT) AS tasks\nFROM R5EVENTS LEFT JOIN R5ACTIVITIES ON EVT_CODE = ACT_EVENT\nWHERE EVT_CODE BETWEEN 101 AND 103\nGROUP BY EVT_CODE ORDER BY EVT_CODE",
    "lines": [
      "COUNT counts filled activity numbers.",
      "Start at jobs and retain unmatched jobs.",
      "Include the three job numbers.",
      "Collapse each job to one count and sort by number."
    ],
    "expected": [
      [
        "EVT_CODE",
        "tasks"
      ],
      [
        [
          101,
          2
        ],
        [
          102,
          1
        ],
        [
          103,
          0
        ]
      ]
    ],
    "mistake": "COUNT(*) counts the retained job row for 103 and reports one. Count the matched activity number.",
    "practice": "Summarize jobs 104 and 105. Return EVT_CODE and tasks, sorted by job number.",
    "hint": "Change the inclusive range to 104 through 105.",
    "solution": "SELECT EVT_CODE, COUNT(ACT_ACT) AS tasks FROM R5EVENTS LEFT JOIN R5ACTIVITIES ON EVT_CODE = ACT_EVENT WHERE EVT_CODE BETWEEN 104 AND 105 GROUP BY EVT_CODE ORDER BY EVT_CODE",
    "answer": [
      [
        "EVT_CODE",
        "tasks"
      ],
      [
        [
          104,
          1
        ],
        [
          105,
          0
        ]
      ]
    ],
    "question": "Why does job 103 appear?",
    "choices": [
      "The left join keeps the job",
      "Every job has a task"
    ],
    "correct": 0
  },
  {
    "id": "relationship-map",
    "level": "Beginner",
    "module": "Relational design",
    "minutes": 8,
    "title": "Read a relationship diagram against the schema",
    "outcome": "Distinguish a declared link from an observed match when tracing a pump repair.",
    "context": "Read a relationship diagram one link at a time. In the map below each line names the columns on both ends. The synthetic work-order schema stores an asset code and organization. Joining both to the equipment key is an inferred link. A matching record supplies evidence for that job.",
    "inputs": [
      [
        "Relationship map (read left to right)",
        [
          "From",
          "To",
          "Evidence"
        ],
        [
          [
            "Activity.ACT_EVENT",
            "Order.EVT_CODE",
            "Declared foreign key"
          ],
          [
            "Order.(EVT_OBJECT, EVT_OBJECT_ORG)",
            "Asset.(OBJ_CODE, OBJ_ORG)",
            "Inferred relationship"
          ]
        ]
      ]
    ],
    "prediction": "For job 101, which two asset fields must match before you can attach a description?",
    "sql": "SELECT EVT_CODE, OBJ_DESC\nFROM R5EVENTS JOIN R5OBJECTS\n ON EVT_OBJECT = OBJ_CODE AND EVT_OBJECT_ORG = OBJ_ORG\nWHERE EVT_CODE = 101",
    "lines": [
      "Show the job and equipment description.",
      "Bring orders alongside equipment.",
      "Require both the asset code and its organization to match.",
      "Trace job 101."
    ],
    "expected": [
      [
        "EVT_CODE",
        "OBJ_DESC"
      ],
      [
        [
          101,
          "Cooling water pump"
        ]
      ]
    ],
    "mistake": "Joining on the equipment code alone can match equipment in another organization when codes repeat.",
    "practice": "Trace job 102 to its equipment. Return EVT_CODE and OBJ_DESC.",
    "hint": "Keep both predicates on the relationship.",
    "solution": "SELECT EVT_CODE, OBJ_DESC FROM R5EVENTS JOIN R5OBJECTS ON EVT_OBJECT = OBJ_CODE AND EVT_OBJECT_ORG = OBJ_ORG WHERE EVT_CODE = 102",
    "answer": [
      [
        "EVT_CODE",
        "OBJ_DESC"
      ],
      [
        [
          102,
          "Drive motor"
        ]
      ]
    ],
    "question": "What does a successful match for job 102 establish?",
    "choices": [
      "A constraint enforces this link",
      "These records match on both values"
    ],
    "correct": 1
  },
  {
    "id": "normalized-records",
    "level": "Beginner",
    "module": "Relational design",
    "minutes": 8,
    "title": "Store the pump description once",
    "outcome": "Reconstruct a readable job sheet from separately stored job and equipment facts.",
    "context": "Normalization places a fact with the thing it describes. A pump has a description; a job has a status. A report can repeat the description for each job. Storing those repeated values in a reporting table is denormalization and calls for a refresh rule.",
    "inputs": [
      [
        "Report excerpt",
        [
          "Job",
          "Equipment description"
        ],
        [
          [
            101,
            "Cooling water pump"
          ],
          [
            104,
            "Cooling water pump"
          ]
        ]
      ]
    ],
    "prediction": "If the pump description is corrected in the asset register, how many rows of this freshly run report will show the correction?",
    "sql": "SELECT EVT_CODE, OBJ_DESC\nFROM R5EVENTS JOIN R5OBJECTS ON EVT_OBJECT = OBJ_CODE AND EVT_OBJECT_ORG = OBJ_ORG\nWHERE OBJ_CODE = 'PUMP-001' AND OBJ_ORG = 'PLANT01'\nORDER BY EVT_CODE",
    "lines": [
      "Ask for job numbers and the current description.",
      "Read each description from the matching equipment record.",
      "Keep the pump at PLANT01.",
      "List its jobs in number order."
    ],
    "expected": [
      [
        "EVT_CODE",
        "OBJ_DESC"
      ],
      [
        [
          101,
          "Cooling water pump"
        ],
        [
          104,
          "Cooling water pump"
        ]
      ]
    ],
    "mistake": "Copying the current description onto every job requires multiple edits after a correction. For a current-state report, read it from equipment.",
    "practice": "For the same pump, return the job number, job status, and current equipment description in job-number order.",
    "hint": "Add EVT_STATUS between EVT_CODE and OBJ_DESC.",
    "solution": "SELECT EVT_CODE, EVT_STATUS, OBJ_DESC FROM R5EVENTS JOIN R5OBJECTS ON EVT_OBJECT = OBJ_CODE AND EVT_OBJECT_ORG = OBJ_ORG WHERE OBJ_CODE = 'PUMP-001' AND OBJ_ORG = 'PLANT01' ORDER BY EVT_CODE",
    "answer": [
      [
        "EVT_CODE",
        "EVT_STATUS",
        "OBJ_DESC"
      ],
      [
        [
          101,
          "Open",
          "Cooling water pump"
        ],
        [
          104,
          "Closed",
          "Cooling water pump"
        ]
      ]
    ],
    "question": "Which requirement calls for a separate historical value?",
    "choices": [
      "Display the current equipment name",
      "Display the name printed when a job closed"
    ],
    "correct": 1
  },
  {
    id: "filter-range",
    level: "Beginner",
    module: "Query fundamentals",
    minutes: 8,
    title: "Which job numbers fall inside the handover range?",
    outcome: "Select an inclusive range and predict both boundary rows.",
    context: "A handover sheet covers consecutive job numbers. WHERE checks each row. BETWEEN includes both ends of a range.",
    inputs: [["Synthetic work log", ["EVT_CODE"], [[101], [102], [103], [104], [105]]]],
    prediction: "If the range starts at 102 and ends at 104, does job 104 appear?",
    sql: "SELECT EVT_CODE\nFROM R5EVENTS\nWHERE EVT_CODE BETWEEN 102 AND 104\nORDER BY EVT_CODE",
    lines: ["Request the number.", "Read the work log.", "Keep 102 through 104, including the endpoints.", "Sort by number."],
    expected: [["EVT_CODE"], [[102], [103], [104]]],
    mistake: "Using > 102 drops the first requested job. Use >= for an inclusive lower bound.",
    practice: "List the job numbers from 101 up to, but excluding, 104 in ascending order.",
    hint: "Use >= for the start and < for the stop.",
    solution: "SELECT EVT_CODE FROM R5EVENTS WHERE EVT_CODE >= 101 AND EVT_CODE < 104 ORDER BY EVT_CODE",
    answer: [["EVT_CODE"], [[101], [102], [103]]],
    question: "Which number passes < 104?",
    choices: ["103", "104"],
    correct: 0
  },
  {
    id: "boolean-groups",
    level: "Beginner",
    module: "Query fundamentals",
    minutes: 8,
    title: "Which open jobs belong on the inspection list?",
    outcome: "Group alternative asset matches under one shared status rule.",
    context: "AND requires both tests to pass. OR accepts either test. Parentheses let you choose which tests belong together.",
    inputs: [["Synthetic work log", ["EVT_CODE", "EVT_OBJECT", "EVT_STATUS"], [[101, "PUMP-001", "Open"], [102, "MOTOR-001", "Closed"], [103, "COMP-001", "Open"], [104, "PUMP-001", "Closed"], [105, "VALVE-001", "Closed"]]]],
    prediction: "Will the closed pump job make the list? What about the open compressor job?",
    sql: "SELECT EVT_CODE\nFROM R5EVENTS\nWHERE EVT_STATUS = 'Open'\n AND (EVT_OBJECT = 'PUMP-001' OR EVT_OBJECT = 'COMP-001')\nORDER BY EVT_CODE",
    lines: ["Display the job number.", "Read the log.", "Require an open job.", "Accept either asset inside the parentheses.", "Sort the surviving jobs."],
    expected: [["EVT_CODE"], [[101], [103]]],
    mistake: "Writing pump OR compressor AND open accepts the closed pump job too. AND binds more tightly than OR.",
    practice: "Return the closed jobs for either the pump or the motor. Show EVT_CODE in ascending order.",
    hint: "Group the asset alternatives or use IN for membership.",
    solution: "SELECT EVT_CODE FROM R5EVENTS WHERE EVT_STATUS = 'Closed' AND EVT_OBJECT IN ('PUMP-001','MOTOR-001') ORDER BY EVT_CODE",
    answer: [["EVT_CODE"], [[102], [104]]],
    question: "Which expression requires a closed status for both assets?",
    choices: ["pump OR (motor AND closed)", "(pump OR motor) AND closed"],
    correct: 1
  },
  {
    id: "null-filters",
    level: "Beginner",
    module: "Query fundamentals",
    minutes: 8,
    title: "Which work orders lack a project code?",
    outcome: "Separate missing project values from known project codes.",
    context: "NULL means that no value is recorded. An ordinary comparison with NULL has an unknown result. WHERE keeps rows only when its test is true.",
    inputs: [["Synthetic work log", ["EVT_CODE", "EVT_PROJECT"], [[101, "SHUT01"], [102, "SHUT01"], [103, "NULL (no value)"], [104, "NULL (no value)"], [105, "NULL (no value)"]]]],
    prediction: "Which jobs have no recorded project? Does that tell you why it is missing?",
    sql: "SELECT EVT_CODE\nFROM R5EVENTS\nWHERE EVT_PROJECT IS NULL\nORDER BY EVT_CODE",
    lines: ["Display job numbers.", "Read the log.", "Keep rows with no project value.", "List the numbers in order."],
    expected: [["EVT_CODE"], [[103], [104], [105]]],
    mistake: "EVT_PROJECT = NULL returns no jobs, even though the log contains missing values. Use IS NULL.",
    practice: "Return EVT_CODE and EVT_PROJECT for jobs with a recorded project, ordered by number.",
    hint: "Use IS NOT NULL.",
    solution: "SELECT EVT_CODE, EVT_PROJECT FROM R5EVENTS WHERE EVT_PROJECT IS NOT NULL ORDER BY EVT_CODE",
    answer: [["EVT_CODE", "EVT_PROJECT"], [[101, "SHUT01"], [102, "SHUT01"]]],
    question: "What happens to a missing project under the filter EVT_PROJECT <> 'SHUT01'?",
    choices: ["It passes", "It is excluded because the comparison is unknown"],
    correct: 1
  },
  {
    id: "like-patterns",
    level: "Beginner",
    module: "Query fundamentals",
    minutes: 8,
    title: "Find jobs by an equipment tag pattern",
    outcome: "Use SQL wildcards to match a family of equipment tags.",
    context: "The stores team remembers the start of a tag. LIKE matches text against a pattern. A percent sign matches any sequence of characters, including an empty sequence. An underscore matches exactly one character.",
    inputs: [["Synthetic work log", ["EVT_CODE", "EVT_OBJECT"], [[101, "PUMP-001"], [102, "MOTOR-001"], [103, "COMP-001"], [104, "PUMP-001"], [105, "VALVE-001"]]]],
    prediction: "Which job numbers share a tag beginning with PUMP-?",
    sql: "SELECT EVT_CODE, EVT_OBJECT\nFROM R5EVENTS\nWHERE EVT_OBJECT LIKE 'PUMP-%'\nORDER BY EVT_CODE",
    lines: ["Request the job and tag.", "Read orders.", "Match tags starting with PUMP-.", "Sort by job number."],
    expected: [["EVT_CODE", "EVT_OBJECT"], [[101, "PUMP-001"], [104, "PUMP-001"]]],
    mistake: "LIKE 'PUMP-_' requires exactly one character after the dash. It misses PUMP-001.",
    practice: "Find jobs with a tag consisting of four characters followed by -001. Return EVT_CODE and EVT_OBJECT, sorted by job number.",
    hint: "Use one underscore per required character.",
    solution: "SELECT EVT_CODE, EVT_OBJECT FROM R5EVENTS WHERE EVT_OBJECT LIKE '____-001' ORDER BY EVT_CODE",
    answer: [["EVT_CODE", "EVT_OBJECT"], [[101, "PUMP-001"], [103, "COMP-001"], [104, "PUMP-001"]]],
    question: "Would PUMP-12 match PUMP-__?",
    choices: ["Yes", "No"],
    correct: 0
  },
  {
    id: "select-expression",
    level: "Beginner",
    module: "Query fundamentals",
    minutes: 8,
    title: "Calculate a scenario value in the result",
    outcome: "Use a numeric expression and an alias to report a hypothetical duration.",
    context: "A planner asks what the recorded durations would look like if doubled. An expression calculates a value for each row. Use the source duration units throughout this scenario.",
    inputs: [["Synthetic work log", ["EVT_CODE", "EVT_DURATION"], [[101, 3.0], [102, 5.0], [103, 2.0], [104, 4.0], [105, 1.0]]]],
    prediction: "For job 101, what value would twice its duration produce?",
    sql: "SELECT EVT_CODE, EVT_DURATION * 2 AS doubled_duration\nFROM R5EVENTS\nWHERE EVT_CODE = 101",
    lines: ["Multiply the stored duration by two and name the result.", "Read the work log.", "Keep job 101."],
    expected: [["EVT_CODE", "doubled_duration"], [[101, 6.0]]],
    mistake: "Selecting EVT_DURATION AS doubled_duration only changes the heading. Include the multiplication to change the displayed value.",
    practice: "For jobs 101 and 102, return EVT_CODE and the duration plus one source unit as adjusted_duration, sorted by number.",
    hint: "Add 1 inside the SELECT expression.",
    solution: "SELECT EVT_CODE, EVT_DURATION + 1 AS adjusted_duration FROM R5EVENTS WHERE EVT_CODE IN (101,102) ORDER BY EVT_CODE",
    answer: [["EVT_CODE", "adjusted_duration"], [[101, 4.0], [102, 6.0]]],
    question: "What happens to the stored durations after this SELECT?",
    choices: ["They double", "They retain their original values"],
    correct: 1
  },
  {
    id: "sort-ties",
    level: "Beginner",
    module: "Query fundamentals",
    minutes: 8,
    title: "Put jobs with the same status in a repeatable order",
    outcome: "Resolve ties with a unique secondary sort key.",
    context: "A printed list needs a predictable order. ORDER BY compares the first sort value and then compares the next value when two rows tie. ASC goes from smaller to larger; DESC reverses it.",
    inputs: [["Synthetic work log", ["EVT_CODE", "EVT_STATUS"], [[101, "Open"], [102, "Closed"], [103, "Open"], [104, "Closed"], [105, "Closed"]]]],
    prediction: "Closed sorts before Open here. Which closed job appears first if the job numbers descend?",
    sql: "SELECT EVT_STATUS, EVT_CODE\nFROM R5EVENTS\nORDER BY EVT_STATUS ASC, EVT_CODE DESC",
    lines: ["Display status and number.", "Read all five cards.", "Sort by status, then put the highest job number first within each status."],
    expected: [["EVT_STATUS", "EVT_CODE"], [["Closed", 105], ["Closed", 104], ["Closed", 102], ["Open", 103], ["Open", 101]]],
    mistake: "Sorting only by status leaves the order within each status unspecified.",
    practice: "Return EVT_STATUS and EVT_CODE with Open first, then Closed. Within each status show the lowest job number first.",
    hint: "Reverse both directions in the example.",
    solution: "SELECT EVT_STATUS, EVT_CODE FROM R5EVENTS ORDER BY EVT_STATUS DESC, EVT_CODE ASC",
    answer: [["EVT_STATUS", "EVT_CODE"], [["Open", 101], ["Open", 103], ["Closed", 102], ["Closed", 104], ["Closed", 105]]],
    question: "Which column breaks ties within a status?",
    choices: ["EVT_STATUS", "EVT_CODE"],
    correct: 1
  },
  {
    id: "result-pages",
    level: "Beginner",
    module: "Query fundamentals",
    minutes: 8,
    title: "Read the second page of a job list",
    outcome: "Retrieve a fixed page from a deterministically sorted result.",
    context: "A small screen shows two jobs at a time. In SQLite LIMIT sets a maximum row count. OFFSET skips rows in the sorted result. This example uses a fixed dataset.",
    inputs: [["Synthetic work log", ["EVT_CODE"], [[101], [102], [103], [104], [105]]]],
    prediction: "After skipping 101 and 102, which two jobs fit on the next page?",
    sql: "SELECT EVT_CODE\nFROM R5EVENTS\nORDER BY EVT_CODE\nLIMIT 2 OFFSET 2",
    lines: ["Show job numbers.", "Read the log.", "Sort by the unique job number.", "Skip two and take up to two."],
    expected: [["EVT_CODE"], [[103], [104]]],
    mistake: "OFFSET 1 overlaps page one. With two rows per page, skip two for page two.",
    practice: "Return the third page of the same list with two jobs per page. Show EVT_CODE only.",
    hint: "Skip the four rows already displayed.",
    solution: "SELECT EVT_CODE FROM R5EVENTS ORDER BY EVT_CODE LIMIT 2 OFFSET 4",
    answer: [["EVT_CODE"], [[105]]],
    question: "Why does the third page contain only one row?",
    choices: ["LIMIT pads pages", "Only one row remains"],
    correct: 1
  },
  {
    id: "logical-query-order",
    level: "Beginner",
    module: "Query fundamentals",
    minutes: 8,
    title: "Predict which row reaches the top of a report",
    outcome: "Trace a query through filtering, projection, sorting and limiting.",
    context: "Read this report as a sequence of decisions: start with work orders, keep closed jobs, choose the output, sort it, then take the first row. This is the logical meaning of the query; the engine can choose its own physical steps.",
    inputs: [["Synthetic work log", ["EVT_CODE", "EVT_STATUS", "EVT_DURATION"], [[101, "Open", 3.0], [102, "Closed", 5.0], [103, "Open", 2.0], [104, "Closed", 4.0], [105, "Closed", 1.0]]]],
    prediction: "Which closed job has the longest duration? Would the answer change if the list were sorted by job number alone?",
    sql: "SELECT EVT_CODE, EVT_DURATION AS duration\nFROM R5EVENTS\nWHERE EVT_STATUS = 'Closed'\nORDER BY duration DESC, EVT_CODE ASC\nLIMIT 1",
    lines: ["Choose the number and name the duration column.", "Start from work orders.", "Keep closed jobs before ranking candidates.", "Compare durations largest first and break ties by job number.", "Return the first sorted row."],
    expected: [["EVT_CODE", "duration"], [[102, 5.0]]],
    mistake: "Ordering by EVT_CODE and taking one row answers which job has the smallest number. Put the measure first to answer a duration question.",
    practice: "Return the shortest open job. Show EVT_CODE and EVT_DURATION as duration. Break ties by lowest job number.",
    hint: "Change the filter to Open and sort duration ascending.",
    solution: "SELECT EVT_CODE, EVT_DURATION AS duration FROM R5EVENTS WHERE EVT_STATUS = 'Open' ORDER BY duration ASC, EVT_CODE ASC LIMIT 1",
    answer: [["EVT_CODE", "duration"], [[103, 2.0]]],
    question: "Which pool of rows competes for first place in the example?",
    choices: ["All jobs", "Closed jobs"],
    correct: 1
  },
  {
    id: "storage-types",
    title: "Is a job number stored as text or as a number?",
    level: "Beginner",
    module: "Data types and functions",
    minutes: 8,
    outcome: "Inspect the SQLite storage type of two values on a job card.",
    context: "A data type describes the kind of value you have. SQLite can report the type of an individual stored value with typeof(). An asset tag contains digits, but the whole tag is text.",
    inputs: [["Values used in this example", ["EVT_CODE", "EVT_OBJECT"], [[101, "PUMP-001"]]]],
    prediction: "What types will the engine report for 101 and PUMP-001?",
    sql: "SELECT typeof(EVT_CODE) AS job_type, typeof(EVT_OBJECT) AS tag_type\nFROM R5EVENTS WHERE EVT_CODE = 101",
    lines: ["Ask SQLite for the two value types and name the answers.", "Inspect one work order."],
    expected: [["job_type", "tag_type"], [["integer", "text"]]],
    mistake: "typeof('EVT_CODE') examines the quoted word itself and returns text. Pass the column name to inspect the stored number.",
    practice: "For job 103 report the types of EVT_DURATION and EVT_PROJECT as duration_type and project_type.",
    hint: "A missing value has its own SQLite type.",
    solution: "SELECT typeof(EVT_DURATION) AS duration_type, typeof(EVT_PROJECT) AS project_type FROM R5EVENTS WHERE EVT_CODE = 103",
    answer: [["duration_type", "project_type"], [["real", "null"]]],
    question: "What does typeof report here?",
    choices: ["The type of the value in this row", "The width of the printed field"],
    correct: 0
  },
  {
    id: "convert-values",
    title: "Keep the fraction when dividing a quantity",
    level: "Beginner",
    module: "Data types and functions",
    minutes: 8,
    outcome: "Convert an integer before division to retain a fractional result.",
    context: "One issued seal must be shared across two accounting allocations. The allocation is a calculation; the issue quantity stays in whole pieces. CAST converts a value to a chosen type. REAL can hold fractions.",
    inputs: [["Values used in this example", ["ISS_PK", "ISS_PART", "ISS_QTY"], [[1, "SEAL", 1], [2, "BEARING", 2], [3, "SEAL", 1]]]],
    prediction: "For issue 1, what should half the quantity be?",
    sql: "SELECT ISS_PK, CAST(ISS_QTY AS REAL) / 2 AS allocation\nFROM R5ISSUES WHERE ISS_PK = 1",
    lines: ["Convert the quantity before dividing by two.", "Use the first issue."],
    expected: [["ISS_PK", "allocation"], [[1, 0.5]]],
    mistake: "CAST(ISS_QTY / 2 AS REAL) converts after integer division has already discarded the fraction.",
    practice: "Split each issue quantity across four allocations. Return ISS_PK and allocation in issue-number order.",
    hint: "Convert an operand before division.",
    solution: "SELECT ISS_PK, CAST(ISS_QTY AS REAL) / 4 AS allocation FROM R5ISSUES ORDER BY ISS_PK",
    answer: [["ISS_PK", "allocation"], [[1, 0.25], [2, 0.5], [3, 0.25]]],
    question: "When must the conversion happen to preserve the fraction?",
    choices: ["After division", "Before division"],
    correct: 1
  },
  {
    id: "round-costs",
    title: "At which step should a cost share be rounded?",
    level: "Beginner",
    module: "Data types and functions",
    minutes: 8,
    outcome: "Apply a stated rounding rule to a per-share cost.",
    context: "The planner needs an estimate per share in source currency units. Divide a single booking cost into three equal shares and round the displayed estimate to two decimal places. A rounded estimate can leave a remainder when multiplied back.",
    inputs: [["Values used in this example", ["BOO_CODE", "BOO_COST"], [[1, 100.0], [2, 60.0], [3, 300.0], [4, 200.0]]]],
    prediction: "Booking 1 costs 100 units. Will three displayed shares add back to exactly 100?",
    sql: "SELECT BOO_CODE, ROUND(BOO_COST / 3.0, 2) AS share\nFROM R5BOOKEDHOURS WHERE BOO_CODE = 1",
    lines: ["Divide the full cost first. ROUND(value, 2) rounds to hundredths.", "Return the estimate for booking 1."],
    expected: [["BOO_CODE", "share"], [[1, 33.33]]],
    mistake: "Rounding the quotient to a whole unit reports 33 instead of 33.33. For exact posting, a separate rule must allocate the remainder.",
    practice: "For each booking report BOO_CODE and a seventh of its cost rounded to two decimal places as share. Sort by booking number.",
    hint: "Apply ROUND after dividing by 7.0.",
    solution: "SELECT BOO_CODE, ROUND(BOO_COST / 7.0, 2) AS share FROM R5BOOKEDHOURS ORDER BY BOO_CODE",
    answer: [["BOO_CODE", "share"], [[1, 14.29], [2, 8.57], [3, 42.86], [4, 28.57]]],
    question: "How much remains after three shares of 33.33 from 100?",
    choices: ["0.01", "0.00"],
    correct: 0
  },
  {
    id: "tag-text",
    title: "Read the family and serial from an equipment tag",
    level: "Beginner",
    module: "Data types and functions",
    minutes: 8,
    outcome: "Extract text on each side of a delimiter without losing leading zeros.",
    context: "A dash separates the family from the serial in these equipment tags. instr finds its position, starting at one. substr extracts a piece of text starting at the given position.",
    inputs: [["Values used in this example", ["EVT_CODE", "EVT_OBJECT"], [[101, "PUMP-001"], [102, "MOTOR-001"], [103, "COMP-001"], [104, "PUMP-001"], [105, "VALVE-001"]]]],
    prediction: "PUMP and MOTOR have different lengths. Where does the serial start on each tag?",
    sql: "SELECT EVT_OBJECT, substr(EVT_OBJECT, 1, instr(EVT_OBJECT, '-') - 1) AS family\nFROM R5EVENTS WHERE EVT_CODE = 102",
    lines: ["Take the characters before the dash.", "Read the motor job."],
    expected: [["EVT_OBJECT", "family"], [["MOTOR-001", "MOTOR"]]],
    mistake: "Taking exactly four characters shortens MOTOR to MOTO. Find the delimiter in each tag.",
    practice: "For each job return EVT_CODE and all characters after the dash as serial, sorted by job number. Preserve 001 as text.",
    hint: "Start one position after the dash. Omit the length to read to the end.",
    solution: "SELECT EVT_CODE, substr(EVT_OBJECT, instr(EVT_OBJECT, '-') + 1) AS serial FROM R5EVENTS ORDER BY EVT_CODE",
    answer: [["EVT_CODE", "serial"], [[101, "001"], [102, "001"], [103, "001"], [104, "001"], [105, "001"]]],
    question: "Why keep the serial as text?",
    choices: ["To preserve the leading zeros", "To sort by duration"],
    correct: 0
  },
  {
    id: "unicode-collation",
    title: "Will two spellings match in SQLite?",
    level: "Beginner",
    module: "Data types and functions",
    minutes: 8,
    outcome: "Predict the limits of SQLite’s built-in case-insensitive text comparison.",
    context: "A collation is a rule for comparing text. SQLite’s built-in NOCASE folds the ASCII letters A through Z. A tag can contain Unicode text even when the selected comparison rule treats accented uppercase and lowercase letters as different.",
    inputs: [["Values used in this example", ["stored_tag", "typed_tag", "upper_sample", "lower_sample"], [["PUMP-001", "pump-001", "É", "é"]]]],
    prediction: "Which pair will NOCASE consider equal?",
    sql: "SELECT EVT_OBJECT = 'pump-001' COLLATE NOCASE AS tag_match,\n 'É' = 'é' COLLATE NOCASE AS accent_match\nFROM R5EVENTS WHERE EVT_CODE = 101",
    lines: ["Compare the stored tag with lowercase input. One means true.", "Repeat the comparison with two illustrative accented letters. Zero means false.", "Use the tag on job 101."],
    expected: [["tag_match", "accent_match"], [[1, 0]]],
    mistake: "Assuming NOCASE understands every alphabet misses some names. Choose a comparison rule verified for the language and engine in use.",
    practice: "Find all jobs for the lowercase input motor-001 using NOCASE. Return EVT_CODE in numeric order.",
    hint: "Put COLLATE NOCASE on the text comparison.",
    solution: "SELECT EVT_CODE FROM R5EVENTS WHERE EVT_OBJECT = 'motor-001' COLLATE NOCASE ORDER BY EVT_CODE",
    answer: [["EVT_CODE"], [[102]]],
    question: "Which pair matches under the bundled NOCASE rule?",
    choices: ["É and é", "M and m"],
    correct: 1
  },
  {
    id: "calendar-month",
    title: "Which meter readings fall in February?",
    level: "Beginner",
    module: "Data types and functions",
    minutes: 8,
    outcome: "Filter ISO calendar dates with an inclusive start and an exclusive end.",
    context: "These compressor meter readings store dates as year-month-day text. In this fixed format their text order follows calendar order. SQLite’s date function can calculate the start of the following month.",
    inputs: [["Values used in this example", ["REA_CODE", "REA_DATE", "REA_READING"], [[1, "2026-01-01", 1000.0], [2, "2026-02-01", 1250.0], [3, "2026-03-01", 1500.0]]]],
    prediction: "Does the reading on March 1 belong to February?",
    sql: "SELECT REA_CODE, REA_READING FROM R5READINGS\nWHERE REA_DATE >= '2026-02-01'\n AND REA_DATE < date('2026-02-01', '+1 month')\nORDER BY REA_CODE",
    lines: ["Request the reading number and meter value.", "Include February 1.", "Stop before March 1.", "Sort the surviving records."],
    expected: [["REA_CODE", "REA_READING"], [[2, 1250.0]]],
    mistake: "BETWEEN includes both endpoints and would include the March reading if March 1 were the upper bound.",
    practice: "Return REA_CODE and REA_READING for January 2026, ordered by reading number.",
    hint: "Move the inclusive start and exclusive end back one month.",
    solution: "SELECT REA_CODE, REA_READING FROM R5READINGS WHERE REA_DATE >= '2026-01-01' AND REA_DATE < '2026-02-01' ORDER BY REA_CODE",
    answer: [["REA_CODE", "REA_READING"], [[1, 1000.0]]],
    question: "Which boundary belongs to the following month?",
    choices: ["The inclusive start", "The exclusive end"],
    correct: 1
  },
  {
    id: "offset-clock",
    title: "Which date does the same instant have in UTC?",
    level: "Beginner",
    module: "Data types and functions",
    minutes: 8,
    outcome: "Convert an explicitly offset timestamp to a UTC reporting date.",
    context: "A time-zone offset gives the difference between local time and UTC. The meter table supplies calendar dates only. For this exercise, attach a hypothetical local inspection time of 00:15 at +05:30 to a meter date. That time is a teaching assumption.",
    inputs: [["Values used in this example", ["REA_DATE", "assumed_local_time", "assumed_offset"], [["2026-02-01", "00:15", "+05:30"]]]],
    prediction: "When the local clock reads 00:15 on February 1, is it still January in UTC?",
    sql: "SELECT date(REA_DATE || 'T00:15:00+05:30') AS utc_day\nFROM R5READINGS WHERE REA_CODE = 2",
    lines: ["Join the stored date to the assumed time and offset. SQLite date() returns the UTC date for this timestamp.", "Use the February reading."],
    expected: [["utc_day"], [["2026-01-31"]]],
    mistake: "Dropping the offset leaves February 1 in the result. An offset identifies the conversion for that instant; a location’s offset can change across dates.",
    practice: "For reading 3, return the full UTC timestamp as utc_time using the same hypothetical time and offset.",
    hint: "Use datetime() to retain the clock time.",
    solution: "SELECT datetime(REA_DATE || 'T00:15:00+05:30') AS utc_time FROM R5READINGS WHERE REA_CODE = 3",
    answer: [["utc_time"], [["2026-02-28 18:45:00"]]],
    question: "Which fact actually came from the meter table?",
    choices: ["The local clock time", "The calendar date"],
    correct: 1
  },
  {
    id: "case-bands",
    title: "Assign a review band to each labor booking",
    level: "Beginner",
    module: "Data types and functions",
    minutes: 8,
    outcome: "Classify booked hours using ordered CASE conditions.",
    context: "CASE chooses the first condition that is true. A planning exercise calls bookings of at least four hours long and all shorter bookings short. The bands are reporting rules for this exercise.",
    inputs: [["Values used in this example", ["BOO_CODE", "BOO_HOURS"], [[1, 2.0], [2, 1.0], [3, 5.0], [4, 4.0]]]],
    prediction: "Which band receives a booking of exactly four hours?",
    sql: "SELECT BOO_CODE, CASE WHEN BOO_HOURS >= 4 THEN 'long' ELSE 'short' END AS band\nFROM R5BOOKEDHOURS ORDER BY BOO_CODE",
    lines: ["Test the inclusive threshold and return a label.", "Read bookings in number order."],
    expected: [["BOO_CODE", "band"], [[1, "short"], [2, "short"], [3, "long"], [4, "long"]]],
    mistake: "A strict > 4 test classifies the four-hour booking as short. Use >= for an inclusive threshold.",
    practice: "Return BOO_CODE and band: extended for at least five hours, long for at least four, otherwise short. Sort by booking number.",
    hint: "Test the highest threshold first.",
    solution: "SELECT BOO_CODE, CASE WHEN BOO_HOURS >= 5 THEN 'extended' WHEN BOO_HOURS >= 4 THEN 'long' ELSE 'short' END AS band FROM R5BOOKEDHOURS ORDER BY BOO_CODE",
    answer: [["BOO_CODE", "band"], [[1, "short"], [2, "short"], [3, "extended"], [4, "long"]]],
    question: "Why test five before four?",
    choices: ["Five hours passes both conditions", "CASE sorts its labels"],
    correct: 0
  },
  {
    id: "coalesce-label",
    title: "Give a missing project a readable label",
    level: "Beginner",
    module: "Data types and functions",
    minutes: 8,
    outcome: "Display a fallback for NULL while preserving known project codes.",
    context: "The handover sheet needs a label when a job has no recorded project. COALESCE returns the first non-NULL argument. Its result can be used as a display value.",
    inputs: [["Values used in this example", ["EVT_CODE", "EVT_PROJECT"], [[101, "SHUT01"], [102, "SHUT01"], [103, "NULL (no value)"], [104, "NULL (no value)"], [105, "NULL (no value)"]]]],
    prediction: "Which jobs will display SHUT01 and which will show the fallback?",
    sql: "SELECT EVT_CODE, COALESCE(EVT_PROJECT, 'Unassigned') AS project_label\nFROM R5EVENTS ORDER BY EVT_CODE",
    lines: ["Try the stored project first, then the fallback.", "List the jobs in order."],
    expected: [["EVT_CODE", "project_label"], [[101, "SHUT01"], [102, "SHUT01"], [103, "Unassigned"], [104, "Unassigned"], [105, "Unassigned"]]],
    mistake: "Putting 'Unassigned' first gives every job that label. A non-NULL literal always wins in that position.",
    practice: "For open jobs only, return EVT_CODE and project_label. Use Pending for a missing project and keep recorded codes. Sort by number.",
    hint: "Filter by status and place the project column first inside COALESCE.",
    solution: "SELECT EVT_CODE, COALESCE(EVT_PROJECT, 'Pending') AS project_label FROM R5EVENTS WHERE EVT_STATUS = 'Open' ORDER BY EVT_CODE",
    answer: [["EVT_CODE", "project_label"], [[101, "SHUT01"], [103, "Pending"]]],
    question: "After displaying Pending, which filter still finds the underlying missing project?",
    choices: ["EVT_PROJECT IS NULL", "EVT_PROJECT = 'Pending'"],
    correct: 0
  },
  {
    id: "matched-tasks",
    level: "Intermediate",
    module: "Combining data",
    minutes: 10,
    title: "Which activities belong on the job sheet?",
    outcome: "Return one row per matched activity with its work-order status.",
    context: "An inner join pairs rows when its ON test is true. Here the activity’s declared job reference identifies its work order. A job with two tasks appears on two lines.",
    inputs: [["Work orders", ["EVT_CODE", "EVT_STATUS"], [[101, "Open"], [102, "Closed"], [103, "Open"], [104, "Closed"], [105, "Closed"]]], ["Activities", ["ACT_EVENT", "ACT_ACT", "ACT_TRADE"], [[101, 10, "MECHANICAL"], [101, 20, "ELECTRICAL"], [102, 10, "ELECTRICAL"], [104, 10, "MECHANICAL"]]]],
    prediction: "How many lines will job 101 contribute? What about 103?",
    sql: "SELECT EVT_CODE, ACT_ACT, EVT_STATUS\nFROM R5EVENTS JOIN R5ACTIVITIES ON EVT_CODE = ACT_EVENT\nORDER BY EVT_CODE, ACT_ACT",
    lines: ["Choose the job, task, and job status.", "Pair each activity with its parent.", "Sort tasks within each job."],
    expected: [["EVT_CODE", "ACT_ACT", "EVT_STATUS"], [[101, 10, "Open"], [101, 20, "Open"], [102, 10, "Closed"], [104, 10, "Closed"]]],
    mistake: "Joining EVT_CODE to ACT_ACT tests job numbers against task numbers and loses valid matches.",
    practice: "Return EVT_CODE and ACT_ACT for activities on closed jobs. Sort by job then activity.",
    hint: "Add a filter on EVT_STATUS after the join.",
    solution: "SELECT EVT_CODE, ACT_ACT FROM R5EVENTS JOIN R5ACTIVITIES ON EVT_CODE = ACT_EVENT WHERE EVT_STATUS = 'Closed' ORDER BY EVT_CODE, ACT_ACT",
    answer: [["EVT_CODE", "ACT_ACT"], [[102, 10], [104, 10]]],
    question: "What does one output row describe?",
    choices: ["One job regardless of task count", "One matched activity"],
    correct: 1
  },
  {
    id: "outer-predicate",
    level: "Intermediate",
    module: "Combining data",
    minutes: 10,
    title: "Keep jobs that have no electrical activity",
    outcome: "Place a child-side filter so that all parent jobs survive.",
    context: "A left join keeps each job. If no activity meets the ON condition, the matching activity columns are NULL. COALESCE supplies a visible label for that case.",
    inputs: [["Work orders", ["EVT_CODE", "EVT_STATUS"], [[101, "Open"], [102, "Closed"], [103, "Open"], [104, "Closed"], [105, "Closed"]]], ["Activities", ["ACT_EVENT", "ACT_ACT", "ACT_TRADE"], [[101, 10, "MECHANICAL"], [101, 20, "ELECTRICAL"], [102, 10, "ELECTRICAL"], [104, 10, "MECHANICAL"]]]],
    prediction: "Which jobs will display None when the roster is restricted to electrical activities?",
    sql: "SELECT EVT_CODE, COALESCE(ACT_TRADE, 'None') AS trade\nFROM R5EVENTS LEFT JOIN R5ACTIVITIES\n ON EVT_CODE = ACT_EVENT AND ACT_TRADE = 'ELECTRICAL'\nORDER BY EVT_CODE",
    lines: ["Display the job and a readable trade label.", "Keep the job side.", "Match only electrical tasks under that job.", "Sort the roster."],
    expected: [["EVT_CODE", "trade"], [[101, "ELECTRICAL"], [102, "ELECTRICAL"], [103, "None"], [104, "None"], [105, "None"]]],
    mistake: "Moving the trade test to WHERE removes jobs whose joined activity is NULL.",
    practice: "Build the same roster for MECHANICAL activities. Return EVT_CODE and trade, with None for unmatched jobs, sorted by job.",
    hint: "Change the trade inside ON.",
    solution: "SELECT EVT_CODE, COALESCE(ACT_TRADE,'None') AS trade FROM R5EVENTS LEFT JOIN R5ACTIVITIES ON EVT_CODE = ACT_EVENT AND ACT_TRADE = 'MECHANICAL' ORDER BY EVT_CODE",
    answer: [["EVT_CODE", "trade"], [[101, "MECHANICAL"], [102, "None"], [103, "None"], [104, "MECHANICAL"], [105, "None"]]],
    question: "Which clause determines whether an activity matches while retaining the job?",
    choices: ["ON", "WHERE"],
    correct: 0
  },
  {
    id: "outer-reconcile",
    level: "Intermediate",
    module: "Combining data",
    minutes: 10,
    title: "Reconcile two lists in both directions",
    outcome: "Identify identifiers present on either list using a full outer join.",
    context: "Compare two handover lists: open jobs and jobs with electrical tasks. RIGHT JOIN retains every row on its right side. FULL OUTER JOIN retains unmatched rows on both sides. DISTINCT makes the task list one row per job.",
    inputs: [["Work orders", ["EVT_CODE", "EVT_STATUS"], [[101, "Open"], [102, "Closed"], [103, "Open"], [104, "Closed"], [105, "Closed"]]], ["Activities", ["ACT_EVENT", "ACT_ACT", "ACT_TRADE"], [[101, 10, "MECHANICAL"], [101, 20, "ELECTRICAL"], [102, 10, "ELECTRICAL"], [104, 10, "MECHANICAL"]]]],
    prediction: "Which job appears on both lists? Which appears only on the electrical list?",
    sql: "WITH open_jobs AS (SELECT EVT_CODE AS job FROM R5EVENTS WHERE EVT_STATUS = 'Open'),\nelectrical AS (SELECT DISTINCT ACT_EVENT AS job FROM R5ACTIVITIES WHERE ACT_TRADE = 'ELECTRICAL')\nSELECT COALESCE(o.job, e.job) AS job,\n CASE WHEN o.job IS NULL THEN 'electrical only' WHEN e.job IS NULL THEN 'open only' ELSE 'both' END AS source\nFROM open_jobs o FULL OUTER JOIN electrical e ON e.job = o.job\nORDER BY job",
    lines: ["Build the open-job list.", "Build the electrical-job list.", "Use whichever job number is present.", "Inspect each side for a missing match.", "Keep both lists and sort the reconciliation."],
    expected: [["job", "source"], [[101, "both"], [102, "electrical only"], [103, "open only"]]],
    mistake: "An inner join returns only the overlap and hides both exceptions.",
    practice: "Use a RIGHT JOIN to retain every electrical job. Show its job number as job and its status as open_status. Match only open work orders and display No open match otherwise. Sort by job.",
    hint: "Put the electrical list on the right and the open-status test in ON.",
    solution: "SELECT e.job AS job, COALESCE(EVT_STATUS,'No open match') AS open_status FROM R5EVENTS RIGHT JOIN (SELECT DISTINCT ACT_EVENT AS job FROM R5ACTIVITIES WHERE ACT_TRADE='ELECTRICAL') e ON EVT_CODE=e.job AND EVT_STATUS='Open' ORDER BY job",
    answer: [["job", "open_status"], [[101, "Open"], [102, "No open match"]]],
    question: "Which join preserves exceptions from both lists?",
    choices: ["RIGHT JOIN", "FULL OUTER JOIN"],
    correct: 1
  },
  {
    id: "cross-roster",
    level: "Intermediate",
    module: "Combining data",
    minutes: 10,
    title: "Generate all candidate job and trade pairs",
    outcome: "Build a planning grid with a cross join and predict its row count.",
    context: "A coordinator wants a checklist for every open job and every trade. CROSS JOIN pairs each selected job with each trade. These rows are candidates for review, independent of actual assignments.",
    inputs: [["Work orders", ["EVT_CODE", "EVT_STATUS"], [[101, "Open"], [102, "Closed"], [103, "Open"], [104, "Closed"], [105, "Closed"]]], ["Trades", ["TRD_CODE"], [["ELECTRICAL"], ["MECHANICAL"]]]],
    prediction: "Two jobs are open and two trades are available. How many review lines will appear?",
    sql: "SELECT EVT_CODE, TRD_CODE\nFROM R5EVENTS CROSS JOIN R5TRADES\nWHERE EVT_STATUS = 'Open'\nORDER BY EVT_CODE, TRD_CODE",
    lines: ["Show each candidate pair.", "Generate every combination.", "Keep open jobs.", "Sort within each job."],
    expected: [["EVT_CODE", "TRD_CODE"], [[101, "ELECTRICAL"], [101, "MECHANICAL"], [103, "ELECTRICAL"], [103, "MECHANICAL"]]],
    mistake: "Counting these pairs as assigned activities overstates scheduled work. Actual assignments are recorded in R5ACTIVITIES.",
    practice: "Create the candidate grid for job 104 alone. Return EVT_CODE and TRD_CODE ordered by trade.",
    hint: "Filter on the job number.",
    solution: "SELECT EVT_CODE, TRD_CODE FROM R5EVENTS CROSS JOIN R5TRADES WHERE EVT_CODE=104 ORDER BY TRD_CODE",
    answer: [["EVT_CODE", "TRD_CODE"], [[104, "ELECTRICAL"], [104, "MECHANICAL"]]],
    question: "Do candidate pairs prove the trades were assigned?",
    choices: ["Yes", "No"],
    correct: 1
  },
  {
    id: "self-join-peers",
    level: "Intermediate",
    module: "Combining data",
    minutes: 10,
    title: "Find two components that share a parent",
    outcome: "Return each sibling pair once by joining equipment links to themselves.",
    context: "A self join gives two names to one table so that two different rows can be compared. Here each row describes a parent and child. Compare links within PLANT01.",
    inputs: [["Equipment links", ["STC_PARENT", "STC_CHILD", "STC_CHILD_ORG"], [["COOL-SYS", "MOTOR-001", "PLANT01"], ["COOL-SYS", "PUMP-001", "PLANT01"]]]],
    prediction: "If motor paired with pump is listed, should pump paired with motor also appear?",
    sql: "SELECT a.STC_CHILD AS first_child, b.STC_CHILD AS second_child\nFROM R5STRUCTURES a JOIN R5STRUCTURES b\n ON a.STC_PARENT = b.STC_PARENT AND a.STC_PARENT_ORG = b.STC_PARENT_ORG\nWHERE a.STC_CHILD_ORG = 'PLANT01' AND b.STC_CHILD_ORG = 'PLANT01'\n AND a.STC_CHILD < b.STC_CHILD\nORDER BY first_child, second_child",
    lines: ["Take one component from each link.", "Read the links under two aliases.", "Match the same parent identity.", "Scope both children to PLANT01.", "Keep one alphabetical direction and sort the pair."],
    expected: [["first_child", "second_child"], [["MOTOR-001", "PUMP-001"]]],
    mistake: "Using <> instead of < emits both directions.",
    practice: "Return the parent as parent and both children as first_child and second_child for each sibling pair in the same scope and order.",
    hint: "Add a.STC_PARENT before the two child columns.",
    solution: "SELECT a.STC_PARENT AS parent, a.STC_CHILD AS first_child, b.STC_CHILD AS second_child FROM R5STRUCTURES a JOIN R5STRUCTURES b ON a.STC_PARENT=b.STC_PARENT AND a.STC_PARENT_ORG=b.STC_PARENT_ORG WHERE a.STC_CHILD_ORG='PLANT01' AND b.STC_CHILD_ORG='PLANT01' AND a.STC_CHILD<b.STC_CHILD ORDER BY first_child,second_child",
    answer: [["parent", "first_child", "second_child"], [["COOL-SYS", "MOTOR-001", "PUMP-001"]]],
    question: "What does the strict ordering remove?",
    choices: ["Self-pairs and reversed pairs", "All sibling pairs"],
    correct: 0
  },
  {
    id: "exists-jobs",
    level: "Intermediate",
    module: "Combining data",
    minutes: 10,
    title: "Which jobs have at least one task?",
    outcome: "Use a correlated subquery to test existence without multiplying jobs.",
    context: "A subquery is a query inside another query. A correlated subquery refers to the current outer row. EXISTS tests whether that inner query finds any row.",
    inputs: [["Work orders", ["EVT_CODE", "EVT_STATUS"], [[101, "Open"], [102, "Closed"], [103, "Open"], [104, "Closed"], [105, "Closed"]]], ["Activities", ["ACT_EVENT", "ACT_ACT", "ACT_TRADE"], [[101, 10, "MECHANICAL"], [101, 20, "ELECTRICAL"], [102, 10, "ELECTRICAL"], [104, 10, "MECHANICAL"]]]],
    prediction: "Job 101 has two tasks. How many times will it appear?",
    sql: "SELECT EVT_CODE FROM R5EVENTS\nWHERE EXISTS (SELECT 1 FROM R5ACTIVITIES WHERE ACT_EVENT = EVT_CODE)\nORDER BY EVT_CODE",
    lines: ["Start with one row per job.", "For that job check whether any task refers to its number.", "Sort the qualifying jobs."],
    expected: [["EVT_CODE"], [[101], [102], [104]]],
    mistake: "Removing ACT_EVENT = EVT_CODE asks whether any activity exists anywhere and admits every job.",
    practice: "Return EVT_CODE for jobs with no activities, sorted by number.",
    hint: "Negate the existence test and keep the correlation.",
    solution: "SELECT EVT_CODE FROM R5EVENTS WHERE NOT EXISTS (SELECT 1 FROM R5ACTIVITIES WHERE ACT_EVENT=EVT_CODE) ORDER BY EVT_CODE",
    answer: [["EVT_CODE"], [[103], [105]]],
    question: "What determines how many times a qualifying job appears here?",
    choices: ["Its task count", "Its one outer work-order row"],
    correct: 1
  },
  {
    id: "set-lists",
    level: "Intermediate",
    module: "Combining data",
    minutes: 10,
    title: "Compare job lists with set operators",
    outcome: "Choose union, intersection, or difference for a job-list question.",
    context: "Set operators compare entire result rows from two queries. UNION removes repeated rows. UNION ALL keeps repeats. INTERSECT returns shared rows. EXCEPT returns rows in the first list that are absent from the second.",
    inputs: [["Work orders", ["EVT_CODE", "EVT_STATUS"], [[101, "Open"], [102, "Closed"], [103, "Open"], [104, "Closed"], [105, "Closed"]]], ["Parts issued", ["ISS_EVENT", "ISS_ACT", "ISS_PART"], [[101, 10, "SEAL"], [102, 10, "BEARING"], [104, 10, "SEAL"]]]],
    prediction: "Which job numbers occur among both open jobs and parts issues?",
    sql: "SELECT EVT_CODE AS job FROM R5EVENTS WHERE EVT_STATUS = 'Open'\nINTERSECT\nSELECT ISS_EVENT FROM R5ISSUES\nORDER BY job",
    lines: ["Build a one-column open-job list.", "Keep distinct rows common to both lists.", "Compare with issue job numbers.", "Sort the shared jobs."],
    expected: [["job"], [[101]]],
    mistake: "Adding status to just one list gives the two queries different column counts. Project the same kind of identifier on both sides.",
    practice: "Return open job numbers with no issue as job in ascending order.",
    hint: "Use the open list first and subtract the issue list.",
    solution: "SELECT EVT_CODE AS job FROM R5EVENTS WHERE EVT_STATUS='Open' EXCEPT SELECT ISS_EVENT FROM R5ISSUES ORDER BY job",
    answer: [["job"], [[103]]],
    question: "Which operator keeps every input occurrence?",
    choices: ["UNION", "UNION ALL"],
    correct: 1
  },
  {
    id: "named-subtotals",
    level: "Intermediate",
    module: "Combining data",
    minutes: 10,
    title: "Count labor once before comparing jobs",
    outcome: "Use a named query to establish one labor subtotal per job.",
    context: "A common table expression (CTE) gives a query a name for one statement. Add hours at the booking grain first. The resulting subtotal can then join to a job header without repeating the bookings.",
    inputs: [["Work orders", ["EVT_CODE", "EVT_STATUS"], [[101, "Open"], [102, "Closed"], [103, "Open"], [104, "Closed"], [105, "Closed"]]], ["Labor bookings", ["BOO_EVENT", "BOO_HOURS"], [[101, 2.0], [101, 1.0], [102, 5.0], [104, 4.0]]]],
    prediction: "How many subtotal rows will job 101 have after its two bookings are grouped?",
    sql: "WITH labor AS (\n SELECT BOO_EVENT AS job, SUM(BOO_HOURS) AS hours FROM R5BOOKEDHOURS GROUP BY BOO_EVENT\n)\nSELECT EVT_CODE, COALESCE(hours, 0) AS hours\nFROM R5EVENTS LEFT JOIN labor ON job = EVT_CODE\nORDER BY EVT_CODE",
    lines: ["Name the intermediate result labor.", "Group booking rows into one sum per job.", "Close the named query.", "Display zero for jobs with no booking.", "Attach the subtotal to each job.", "Sort by job."],
    expected: [["EVT_CODE", "hours"], [[101, 3.0], [102, 5.0], [103, 0], [104, 4.0], [105, 0]]],
    mistake: "Joining a subtotal back to every task repeats it once per task. Keep the final report at one row per job.",
    practice: "For closed jobs only return EVT_CODE and hours using the same zero rule, sorted by job.",
    hint: "Filter the job headers after the left join.",
    solution: "WITH labor AS (SELECT BOO_EVENT AS job,SUM(BOO_HOURS) AS hours FROM R5BOOKEDHOURS GROUP BY BOO_EVENT) SELECT EVT_CODE, COALESCE(hours,0) AS hours FROM R5EVENTS LEFT JOIN labor ON job=EVT_CODE WHERE EVT_STATUS='Closed' ORDER BY EVT_CODE",
    answer: [["EVT_CODE", "hours"], [[102, 5.0], [104, 4.0], [105, 0]]],
    question: "Which column identifies a row in the labor subtotal?",
    choices: ["Job", "Activity"],
    correct: 0
  },
  {
    id: "recursive-equipment",
    level: "Intermediate",
    module: "Combining data",
    minutes: 10,
    title: "Trace the cooling system to its descendants",
    outcome: "Use a recursive CTE to find reachable equipment by code and organization.",
    context: "A recursive query starts with an anchor row, then uses discovered rows to find more. Start at COOL-SYS in PLANT01. Keep the organization with every code so a repeated code at another plant cannot redirect the search.",
    inputs: [["Equipment links", ["STC_PARENT", "STC_CHILD", "STC_CHILD_ORG"], [["COOL-SYS", "MOTOR-001", "PLANT01"], ["COOL-SYS", "PUMP-001", "PLANT01"]]]],
    prediction: "Which two children will be reached? Does the anchor also appear?",
    sql: "WITH RECURSIVE tree(code, org) AS (\n VALUES ('COOL-SYS','PLANT01')\n UNION\n SELECT STC_CHILD, STC_CHILD_ORG FROM R5STRUCTURES JOIN tree ON STC_PARENT=code AND STC_PARENT_ORG=org\n)\nSELECT code, org FROM tree ORDER BY org, code",
    lines: ["Name the two columns that identify a visited node.", "Seed the traversal with the system.", "Keep each distinct identity once.", "Follow each matching parent link to its child.", "Finish the recursive definition.", "Display all visited nodes including the seed."],
    expected: [["code", "org"], [["COOL-SYS", "PLANT01"], ["MOTOR-001", "PLANT01"], ["PUMP-001", "PLANT01"]]],
    mistake: "UNION ALL can revisit nodes indefinitely on cyclic data. UNION deduplicates the two identity columns here. Adding depth to the row changes that guarantee.",
    practice: "Return descendants of the same system, excluding the anchor. Show code and org ordered by org then code.",
    hint: "Filter the final result after the traversal.",
    solution: "WITH RECURSIVE tree(code,org) AS (VALUES ('COOL-SYS','PLANT01') UNION SELECT STC_CHILD,STC_CHILD_ORG FROM R5STRUCTURES JOIN tree ON STC_PARENT=code AND STC_PARENT_ORG=org) SELECT code,org FROM tree WHERE NOT (code='COOL-SYS' AND org='PLANT01') ORDER BY org,code",
    answer: [["code", "org"], [["MOTOR-001", "PLANT01"], ["PUMP-001", "PLANT01"]]],
    question: "What makes the traversal stop on this dataset?",
    choices: ["The outer ORDER BY", "No new identities remain"],
    correct: 1
  },
  {
    id: "group-threshold",
    level: "Intermediate",
    module: "Reporting and analytics",
    minutes: 10,
    title: "Which jobs consumed at least four booked hours?",
    outcome: "Filter job subtotals with HAVING.",
    context: "A booking records one labor entry. A job can have several. GROUP BY collects entries for each job; HAVING tests the resulting subtotal. This report measures booked labor hours.",
    inputs: [["Booking ledger", ["BOO_CODE", "BOO_EVENT", "BOO_TRADE", "BOO_HOURS", "BOO_RATE", "BOO_COST"], [[1, 101, "MECHANICAL", 2.0, 50.0, 100.0], [2, 101, "ELECTRICAL", 1.0, 60.0, 60.0], [3, 102, "ELECTRICAL", 5.0, 60.0, 300.0], [4, 104, "MECHANICAL", 4.0, 50.0, 200.0]]]],
    prediction: "Job 101 has two bookings. Will their sum reach four hours?",
    sql: "SELECT BOO_EVENT, SUM(BOO_HOURS) AS hours\nFROM R5BOOKEDHOURS GROUP BY BOO_EVENT\nHAVING SUM(BOO_HOURS) >= 4 ORDER BY BOO_EVENT",
    lines: ["Add hours within each job.", "Form one group per job number.", "Keep qualifying groups and sort by job."],
    expected: [["BOO_EVENT", "hours"], [[102, 5.0], [104, 4.0]]],
    mistake: "Filtering individual bookings before summing can discard small entries that belong in the total.",
    practice: "Return BOO_EVENT and hours for jobs totaling at least three booked hours, in job order.",
    hint: "Change the group threshold.",
    solution: "SELECT BOO_EVENT,SUM(BOO_HOURS) AS hours FROM R5BOOKEDHOURS GROUP BY BOO_EVENT HAVING SUM(BOO_HOURS)>=3 ORDER BY BOO_EVENT",
    answer: [["BOO_EVENT", "hours"], [[101, 3.0], [102, 5.0], [104, 4.0]]],
    question: "Which test sees the complete job subtotal?",
    choices: ["WHERE", "HAVING"],
    correct: 1
  },
  {
    id: "weighted-rate",
    level: "Intermediate",
    module: "Reporting and analytics",
    minutes: 10,
    title: "What hourly rate did the job actually incur?",
    outcome: "Calculate an effective hourly rate weighted by booked hours.",
    context: "A one-hour booking and a two-hour booking contribute different amounts to cost. The effective hourly rate is total booked cost divided by total booked hours, in source currency units per hour. Round only the displayed answer.",
    inputs: [["Booking ledger", ["BOO_CODE", "BOO_EVENT", "BOO_TRADE", "BOO_HOURS", "BOO_RATE", "BOO_COST"], [[1, 101, "MECHANICAL", 2.0, 50.0, 100.0], [2, 101, "ELECTRICAL", 1.0, 60.0, 60.0], [3, 102, "ELECTRICAL", 5.0, 60.0, 300.0], [4, 104, "MECHANICAL", 4.0, 50.0, 200.0]]]],
    prediction: "On job 101, more time was booked at 50 than at 60. Which rate should the result be closer to?",
    sql: "SELECT BOO_EVENT, ROUND(SUM(BOO_COST) / NULLIF(SUM(BOO_HOURS),0),2) AS effective_rate\nFROM R5BOOKEDHOURS WHERE BOO_EVENT=101 GROUP BY BOO_EVENT",
    lines: ["Divide cost by hours. NULLIF leaves a zero-hour rate undefined.", "Include each booking on job 101 once."],
    expected: [["BOO_EVENT", "effective_rate"], [[101, 53.33]]],
    mistake: "AVG(BOO_RATE) gives 55 because each booking gets equal weight. The ledger shows 160 cost units over three hours.",
    practice: "Calculate one effective_rate across the entire booking ledger, rounded to two decimals.",
    hint: "Remove the job filter and grouping. Return only the rate.",
    solution: "SELECT ROUND(SUM(BOO_COST)/NULLIF(SUM(BOO_HOURS),0),2) AS effective_rate FROM R5BOOKEDHOURS",
    answer: [["effective_rate"], [[55.0]]],
    question: "What supplies the weight?",
    choices: ["Hours booked", "Number of job headers"],
    correct: 0
  },
  {
    id: "status-share",
    level: "Intermediate",
    module: "Reporting and analytics",
    minutes: 10,
    title: "What percentage of the register is open?",
    outcome: "Choose the denominator for a status percentage.",
    context: "A snapshot percentage divides qualifying jobs by all jobs in scope. Here each register row represents one job. Multiplying by 100.0 expresses the ratio as a percentage and keeps fractional values.",
    inputs: [["Job register", ["EVT_CODE", "EVT_STATUS", "EVT_OBJECT"], [[101, "Open", "PUMP-001"], [102, "Closed", "MOTOR-001"], [103, "Open", "COMP-001"], [104, "Closed", "PUMP-001"], [105, "Closed", "VALVE-001"]]]],
    prediction: "Two of five jobs are open. What would happen to the denominator if you removed closed jobs first?",
    sql: "SELECT ROUND(100.0 * SUM(CASE WHEN EVT_STATUS='Open' THEN 1 ELSE 0 END) / NULLIF(COUNT(*),0),1) AS open_pct\nFROM R5EVENTS",
    lines: ["Count open rows in the numerator and all rows in the denominator. A zero denominator yields NULL.", "Use the full register."],
    expected: [["open_pct"], [[40.0]]],
    mistake: "Filtering to Open before counting makes the denominator two and reports 100 percent.",
    practice: "Return closed_pct for the full register, rounded to one decimal place.",
    hint: "Change the numerator condition and heading.",
    solution: "SELECT ROUND(100.0*SUM(CASE WHEN EVT_STATUS='Closed' THEN 1 ELSE 0 END)/NULLIF(COUNT(*),0),1) AS closed_pct FROM R5EVENTS",
    answer: [["closed_pct"], [[60.0]]],
    question: "What does the denominator count?",
    choices: ["All jobs in scope", "Only closed jobs"],
    correct: 0
  },
  {
    id: "trade-pivot",
    level: "Intermediate",
    module: "Reporting and analytics",
    minutes: 10,
    title: "Show both trades on one job line",
    outcome: "Pivot booked hours into named trade columns.",
    context: "The planner wants one line per job and one column per trade. A conditional sum sends each booking to the appropriate column. This report covers jobs with bookings.",
    inputs: [["Booking ledger", ["BOO_CODE", "BOO_EVENT", "BOO_TRADE", "BOO_HOURS", "BOO_RATE", "BOO_COST"], [[1, 101, "MECHANICAL", 2.0, 50.0, 100.0], [2, 101, "ELECTRICAL", 1.0, 60.0, 60.0], [3, 102, "ELECTRICAL", 5.0, 60.0, 300.0], [4, 104, "MECHANICAL", 4.0, 50.0, 200.0]]]],
    prediction: "Which job has a nonzero value in both columns?",
    sql: "SELECT BOO_EVENT,\n SUM(CASE WHEN BOO_TRADE='MECHANICAL' THEN BOO_HOURS ELSE 0 END) AS mechanical,\n SUM(CASE WHEN BOO_TRADE='ELECTRICAL' THEN BOO_HOURS ELSE 0 END) AS electrical\nFROM R5BOOKEDHOURS GROUP BY BOO_EVENT ORDER BY BOO_EVENT",
    lines: ["Keep the job identifier.", "Sum mechanical hours.", "Sum electrical hours.", "Collapse the bookings to one row per job."],
    expected: [["BOO_EVENT", "mechanical", "electrical"], [[101, 2.0, 1.0], [102, 0, 5.0], [104, 4.0, 0]]],
    mistake: "Grouping by trade as well splits the two columns across separate job rows.",
    practice: "For job 101 return one row with mechanical and electrical booking counts, using those column names.",
    hint: "Sum ones instead of hours and filter to job 101.",
    solution: "SELECT SUM(CASE WHEN BOO_TRADE='MECHANICAL' THEN 1 ELSE 0 END) AS mechanical,SUM(CASE WHEN BOO_TRADE='ELECTRICAL' THEN 1 ELSE 0 END) AS electrical FROM R5BOOKEDHOURS WHERE BOO_EVENT=101",
    answer: [["mechanical", "electrical"], [[1, 1]]],
    question: "What does each example cell measure?",
    choices: ["Labor hours", "Cost units"],
    correct: 0
  },
  {
    id: "grouping-levels",
    level: "Intermediate",
    module: "Reporting and analytics",
    minutes: 10,
    title: "Reconcile trade subtotals to the ledger",
    outcome: "Produce a report at two grouping levels in SQLite.",
    context: "A grouping set specifies one level of aggregation. This report needs a subtotal per trade and a total over all trades. In the browser engine use two grouped queries joined with UNION ALL to express those levels.",
    inputs: [["Booking ledger", ["BOO_CODE", "BOO_EVENT", "BOO_TRADE", "BOO_HOURS", "BOO_RATE", "BOO_COST"], [[1, 101, "MECHANICAL", 2.0, 50.0, 100.0], [2, 101, "ELECTRICAL", 1.0, 60.0, 60.0], [3, 102, "ELECTRICAL", 5.0, 60.0, 300.0], [4, 104, "MECHANICAL", 4.0, 50.0, 200.0]]]],
    prediction: "If you add the trade subtotals to the grand total, how many times have you counted each hour?",
    sql: "SELECT BOO_TRADE AS label,SUM(BOO_HOURS) AS hours FROM R5BOOKEDHOURS GROUP BY BOO_TRADE\nUNION ALL\nSELECT 'Total',SUM(BOO_HOURS) FROM R5BOOKEDHOURS\nORDER BY label",
    lines: ["Calculate trade subtotals.", "Append the next grouping level.", "Aggregate the full ledger once.", "Sort labels for a repeatable display."],
    expected: [["label", "hours"], [["ELECTRICAL", 6.0], ["MECHANICAL", 6.0], ["Total", 12.0]]],
    mistake: "Adding every displayed row counts each booking twice. Reconcile the sum of trade rows against the Total row.",
    practice: "Build the same two levels for booked cost. Return label and cost, ordered by label.",
    hint: "Use BOO_COST in both aggregations.",
    solution: "SELECT BOO_TRADE AS label,SUM(BOO_COST) AS cost FROM R5BOOKEDHOURS GROUP BY BOO_TRADE UNION ALL SELECT 'Total',SUM(BOO_COST) FROM R5BOOKEDHOURS ORDER BY label",
    answer: [["label", "cost"], [["ELECTRICAL", 360.0], ["MECHANICAL", 300.0], ["Total", 660.0]]],
    question: "Which rows alone reconcile to the grand total?",
    choices: ["The trade rows", "All rows including Total"],
    correct: 0
  },
  {
    id: "rank-jobs",
    level: "Intermediate",
    module: "Reporting and analytics",
    minutes: 10,
    title: "Which jobs tie for the most bookings?",
    outcome: "Rank grouped counts while giving tied jobs the same position.",
    context: "A window function compares rows while keeping each output row. First count bookings for each job. DENSE_RANK gives equal counts the same rank and uses consecutive ranks.",
    inputs: [["Booking ledger", ["BOO_CODE", "BOO_EVENT", "BOO_TRADE", "BOO_HOURS", "BOO_RATE", "BOO_COST"], [[1, 101, "MECHANICAL", 2.0, 50.0, 100.0], [2, 101, "ELECTRICAL", 1.0, 60.0, 60.0], [3, 102, "ELECTRICAL", 5.0, 60.0, 300.0], [4, 104, "MECHANICAL", 4.0, 50.0, 200.0]]]],
    prediction: "Jobs 102 and 104 each have one booking. Should they get different ranks?",
    sql: "WITH counts AS (SELECT BOO_EVENT,COUNT(*) AS bookings FROM R5BOOKEDHOURS GROUP BY BOO_EVENT)\nSELECT BOO_EVENT,bookings,DENSE_RANK() OVER (ORDER BY bookings DESC) AS place\nFROM counts ORDER BY place,BOO_EVENT",
    lines: ["Produce one count per job.", "Rank the counts from largest down.", "Use job number only to order tied rows for display."],
    expected: [["BOO_EVENT", "bookings", "place"], [[101, 2, 1], [102, 1, 2], [104, 1, 2]]],
    mistake: "Adding job number inside the ranking window breaks the tie even when the counts match.",
    practice: "Rank jobs by total booked hours, highest first. Return BOO_EVENT, hours and place. Sort by place then job number.",
    hint: "Sum hours before ranking.",
    solution: "WITH h AS (SELECT BOO_EVENT,SUM(BOO_HOURS) AS hours FROM R5BOOKEDHOURS GROUP BY BOO_EVENT) SELECT BOO_EVENT,hours,DENSE_RANK() OVER(ORDER BY hours DESC) AS place FROM h ORDER BY place,BOO_EVENT",
    answer: [["BOO_EVENT", "hours", "place"], [[102, 5.0, 1], [104, 4.0, 2], [101, 3.0, 3]]],
    question: "Where should a display-only tie breaker go?",
    choices: ["Inside DENSE_RANK", "In the final ORDER BY"],
    correct: 1
  },
  {
    id: "moving-frame",
    level: "Intermediate",
    module: "Reporting and analytics",
    minutes: 10,
    title: "Smooth the last two meter readings",
    outcome: "Calculate a two-observation moving average with an explicit window frame.",
    context: "A frame identifies which neighboring rows contribute to a window calculation. Average the current and preceding meter observations, independently per meter. The answer is an average meter level in hours; it measures neither consumption nor a daily rate.",
    inputs: [["Compressor hour meter", ["REA_CODE", "REA_METER", "REA_DATE", "REA_READING"], [[1, "HOUR-C", "2026-01-01", 1000.0], [2, "HOUR-C", "2026-02-01", 1250.0], [3, "HOUR-C", "2026-03-01", 1500.0]]]],
    prediction: "What enters February’s average? How many observations are available in January’s frame?",
    sql: "SELECT REA_DATE, AVG(REA_READING) OVER (\n PARTITION BY REA_METER ORDER BY REA_DATE,REA_CODE\n ROWS BETWEEN 1 PRECEDING AND CURRENT ROW) AS moving_level\nFROM R5READINGS ORDER BY REA_DATE,REA_CODE",
    lines: ["Average observed levels.", "Restart for each meter; use reading number to settle date ties.", "Include at most two observations.", "Display oldest first."],
    expected: [["REA_DATE", "moving_level"], [["2026-01-01", 1000.0], ["2026-02-01", 1125.0], ["2026-03-01", 1375.0]]],
    mistake: "An unbounded preceding frame turns March into a cumulative average over three observations.",
    practice: "Use up to three observations per meter. Return REA_DATE and moving_level in date and reading-number order.",
    hint: "Start the frame two rows before the current row.",
    solution: "SELECT REA_DATE,AVG(REA_READING) OVER(PARTITION BY REA_METER ORDER BY REA_DATE,REA_CODE ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS moving_level FROM R5READINGS ORDER BY REA_DATE,REA_CODE",
    answer: [["REA_DATE", "moving_level"], [["2026-01-01", 1000.0], ["2026-02-01", 1125.0], ["2026-03-01", 1250.0]]],
    question: "Does a two-row frame always span two calendar months?",
    choices: ["Yes", "No; observations can be irregular"],
    correct: 1
  },
  {
    id: "meter-periods",
    level: "Intermediate",
    module: "Reporting and analytics",
    minutes: 10,
    title: "How fast did the compressor accumulate hours?",
    outcome: "Compare adjacent readings using actual elapsed calendar days.",
    context: "The cumulative hour meter rose by the same amount in both intervals. February is shorter, so the daily rates can differ. LAG retrieves the preceding observation for the same meter. Assume no reset between these readings.",
    inputs: [["Compressor hour meter", ["REA_CODE", "REA_METER", "REA_DATE", "REA_READING"], [[1, "HOUR-C", "2026-01-01", 1000.0], [2, "HOUR-C", "2026-02-01", 1250.0], [3, "HOUR-C", "2026-03-01", 1500.0]]]],
    prediction: "Which interval has the higher hours-per-day rate?",
    sql: "WITH intervals AS (SELECT REA_DATE,REA_READING-LAG(REA_READING) OVER w AS gain,\n julianday(REA_DATE)-julianday(LAG(REA_DATE) OVER w) AS days\n FROM R5READINGS WINDOW w AS (PARTITION BY REA_METER ORDER BY REA_DATE,REA_CODE))\nSELECT REA_DATE,ROUND(gain/NULLIF(days,0),2) AS hours_per_day FROM intervals WHERE days>0 ORDER BY REA_DATE",
    lines: ["Subtract the previous meter level.", "Subtract calendar dates to get elapsed days.", "Use the same meter and order for both comparisons.", "Exclude incomplete or zero-length intervals and round the daily rate."],
    expected: [["REA_DATE", "hours_per_day"], [["2026-02-01", 8.06], ["2026-03-01", 8.93]]],
    mistake: "Dividing both changes by 30 hides the difference between a 31-day and a 28-day interval.",
    practice: "Return the end date and elapsed days for each positive-length interval as REA_DATE and days. Sort by date.",
    hint: "Retain the date difference before calculating the rate.",
    solution: "WITH d AS (SELECT REA_DATE,julianday(REA_DATE)-julianday(LAG(REA_DATE) OVER(PARTITION BY REA_METER ORDER BY REA_DATE,REA_CODE)) AS days FROM R5READINGS) SELECT REA_DATE,days FROM d WHERE days>0 ORDER BY REA_DATE",
    answer: [["REA_DATE", "days"], [["2026-02-01", 31.0], ["2026-03-01", 28.0]]],
    question: "Why omit the first observation?",
    choices: ["It has no earlier baseline", "Its meter reading is zero"],
    correct: 0
  },
  {
    id: "consecutive-islands",
    level: "Intermediate",
    module: "Reporting and analytics",
    minutes: 10,
    title: "Find consecutive runs of closed job numbers",
    outcome: "Group consecutive integer identifiers into separate runs.",
    context: "An island is a consecutive run in an ordered sequence. This exercise measures adjacency in job numbers. It makes no assumption about the dates jobs were closed. Each job number is unique.",
    inputs: [["Job register", ["EVT_CODE", "EVT_STATUS", "EVT_OBJECT"], [[101, "Open", "PUMP-001"], [102, "Closed", "MOTOR-001"], [103, "Open", "COMP-001"], [104, "Closed", "PUMP-001"], [105, "Closed", "VALVE-001"]]]],
    prediction: "Closed jobs are 102, 104 and 105. Where does the gap split the sequence?",
    sql: "WITH marked AS (SELECT EVT_CODE, EVT_CODE-ROW_NUMBER() OVER (ORDER BY EVT_CODE) AS grp\n FROM R5EVENTS WHERE EVT_STATUS='Closed')\nSELECT MIN(EVT_CODE) AS first_job,MAX(EVT_CODE) AS last_job,COUNT(*) AS jobs\nFROM marked GROUP BY grp ORDER BY first_job",
    lines: ["Subtract the row position from each job number. Consecutive numbers yield a constant difference.", "Assign positions among closed jobs only.", "Summarize each run using its endpoints and size.", "Use the difference to group and sort the runs."],
    expected: [["first_job", "last_job", "jobs"], [[102, 102, 1], [104, 105, 2]]],
    mistake: "Numbering the full register before filtering can make separated closed jobs appear in the same run.",
    practice: "Report runs of open job numbers as first_job, last_job and jobs, ordered by first_job.",
    hint: "Apply the open-status filter inside the CTE.",
    solution: "WITH m AS (SELECT EVT_CODE,EVT_CODE-ROW_NUMBER() OVER(ORDER BY EVT_CODE) AS grp FROM R5EVENTS WHERE EVT_STATUS='Open') SELECT MIN(EVT_CODE) AS first_job,MAX(EVT_CODE) AS last_job,COUNT(*) AS jobs FROM m GROUP BY grp ORDER BY first_job",
    answer: [["first_job", "last_job", "jobs"], [[101, 101, 1], [103, 103, 1]]],
    question: "What does an island establish here?",
    choices: ["A continuous time interval", "Adjacent job identifiers within the selected status"],
    correct: 1
  },
  {
    id: "define-table",
    level: "Intermediate",
    module: "Defining and changing data",
    minutes: 10,
    title: "Define a parts balance",
    outcome: "Create a table with a key and a calculated inventory value.",
    context: "Practice on a fresh, disposable SQLite database. Each run starts from the setup shown below.",
    inputs: [["Starting state", ["Object", "Contents"], [["Database", "Empty"]]]],
    prediction: "If two seals cost 30 each, what should the value column contain?",
    sql: "CREATE TABLE balance (part TEXT PRIMARY KEY NOT NULL, qty INTEGER NOT NULL, price INTEGER NOT NULL, value INTEGER GENERATED ALWAYS AS (qty * price) STORED);\nINSERT INTO balance (part,qty,price) VALUES ('SEAL',2,30);",
    lines: ["Define one balance row per part. Store prices in whole source currency units in this exercise.", "Supply only the input fields; SQLite calculates value."],
    expected: [["part", "qty", "price", "value"], [["SEAL", 2, 30, 60]]],
    mistake: "Supplying a value for the generated column causes the insert to fail.",
    practice: "Create the same balance table. Insert three seals priced at 30 and one bearing priced at 40. Let SQLite compute both values.",
    hint: "Name only part, qty and price in the insert.",
    solution: "CREATE TABLE balance (part TEXT PRIMARY KEY NOT NULL, qty INTEGER NOT NULL, price INTEGER NOT NULL, value INTEGER GENERATED ALWAYS AS (qty*price) STORED); INSERT INTO balance(part,qty,price) VALUES ('SEAL',3,30),('BEARING',1,40);",
    answer: [["part", "qty", "price", "value"], [["BEARING", 1, 40, 40], ["SEAL", 3, 30, 90]]],
    question: "What supplies value when qty changes?",
    choices: ["The generated expression", "The user must enter it again"],
    correct: 0,
    sandbox: {"setup": "", "inspect": "SELECT part,qty,price,value FROM balance ORDER BY part"}
  },
  {
    id: "insert-default",
    level: "Intermediate",
    module: "Defining and changing data",
    minutes: 10,
    title: "Register a job with a default status",
    outcome: "Insert rows using SQLite’s generated integer key and a column default.",
    context: "Practice on a fresh, disposable SQLite database. Each run starts from the setup shown below.",
    inputs: [["Starting state", ["Object", "Contents"], [["job", "101 Open · 102 Closed"]]]],
    prediction: "Which status and number will the next job receive?",
    sql: "INSERT INTO job DEFAULT VALUES;",
    lines: ["Omit both columns. SQLite assigns an integer key and uses the declared status default."],
    expected: [["id", "status"], [[101, "Open"], [102, "Closed"], [103, "Open"]]],
    mistake: "Inserting an explicit NULL status breaks NOT NULL. Omit the column to apply its default.",
    practice: "Add two jobs in order. Let the first take its default status and give the second the status Held. Let SQLite assign both identifiers.",
    hint: "Use two INSERT statements.",
    solution: "INSERT INTO job DEFAULT VALUES; INSERT INTO job(status) VALUES ('Held');",
    answer: [["id", "status"], [[101, "Open"], [102, "Closed"], [103, "Open"], [104, "Held"]]],
    question: "SQL Server can allocate NEXT VALUE FOR from a sequence before an insert, and a rollback can leave a gap. Does this SQLite integer key promise the same allocation behavior?",
    choices: ["Yes", "No; sequence and identity rules depend on the engine"],
    correct: 1,
    sandbox: {"setup": "CREATE TABLE job (id INTEGER PRIMARY KEY, status TEXT NOT NULL DEFAULT 'Open'); INSERT INTO job VALUES (101,'Open'),(102,'Closed');", "inspect": "SELECT id,status FROM job ORDER BY id"}
  },
  {
    id: "scoped-update",
    level: "Intermediate",
    module: "Defining and changing data",
    minutes: 10,
    title: "Close the right job",
    outcome: "Change one identified row while preserving another.",
    context: "Practice on a fresh, disposable SQLite database. Each run starts from the setup shown below.",
    inputs: [["Starting state", ["Object", "Contents"], [["job", "101 Open · 102 Closed"]]]],
    prediction: "Which row will still be Closed after job 101 goes on hold?",
    sql: "UPDATE job SET status='Held' WHERE id=101;",
    lines: ["SET supplies the new status. WHERE limits the change to one job."],
    expected: [["id", "status"], [[101, "Held"], [102, "Closed"]]],
    mistake: "Omitting the filter puts both jobs on hold.",
    practice: "Reopen job 102. Keep job 101 unchanged.",
    hint: "Filter by the primary key.",
    solution: "UPDATE job SET status='Open' WHERE id=102;",
    answer: [["id", "status"], [[101, "Open"], [102, "Open"]]],
    question: "What limits the affected rows?",
    choices: ["SET", "WHERE"],
    correct: 1,
    sandbox: {"setup": "CREATE TABLE job (id INTEGER PRIMARY KEY, status TEXT NOT NULL DEFAULT 'Open'); INSERT INTO job VALUES (101,'Open'),(102,'Closed');", "inspect": "SELECT id,status FROM job ORDER BY id"}
  },
  {
    id: "scoped-delete",
    level: "Intermediate",
    module: "Defining and changing data",
    minutes: 10,
    title: "Remove only a canceled import row",
    outcome: "Delete one staging row using its source status.",
    context: "Practice on a fresh, disposable SQLite database. Each run starts from the setup shown below.",
    inputs: [["Starting state", ["Object", "Contents"], [["job", "101 Open · 102 Closed"]]]],
    prediction: "Which row remains after closed entries are removed?",
    sql: "DELETE FROM job WHERE status='Closed';",
    lines: ["Test the status of each disposable staging row and remove matching entries."],
    expected: [["id", "status"], [[101, "Open"]]],
    mistake: "DELETE without WHERE empties the table.",
    practice: "Remove only the open staging row. Keep the closed row.",
    hint: "Match the exact stored status.",
    solution: "DELETE FROM job WHERE status='Open';",
    answer: [["id", "status"], [[102, "Closed"]]],
    question: "What does a filtered DELETE remove?",
    choices: ["Matching rows", "The table definition"],
    correct: 0,
    sandbox: {"setup": "CREATE TABLE job (id INTEGER PRIMARY KEY, status TEXT NOT NULL DEFAULT 'Open'); INSERT INTO job VALUES (101,'Open'),(102,'Closed');", "inspect": "SELECT id,status FROM job ORDER BY id"}
  },
  {
    id: "upsert-stock",
    level: "Intermediate",
    module: "Defining and changing data",
    minutes: 10,
    title: "Apply a stock snapshot twice",
    outcome: "Use an upsert to replace a quantity when its part key already exists.",
    context: "Practice on a fresh, disposable SQLite database. Each run starts from the setup shown below.",
    inputs: [["Starting state", ["Object", "Contents"], [["stock", "SEAL · 2 pieces"]]]],
    prediction: "The snapshot says five seals. Should the new balance be five or seven?",
    sql: "INSERT INTO stock VALUES ('SEAL',5) ON CONFLICT(part) DO UPDATE SET qty=excluded.qty;",
    lines: ["Attempt the insert. On a duplicate part key, copy the incoming snapshot quantity."],
    expected: [["part", "qty"], [["SEAL", 5]]],
    mistake: "Adding incoming qty treats a snapshot as a movement and inflates the balance after a retry.",
    practice: "Apply the same snapshot twice: SEAL has 4 pieces and BEARING has 1. After either import the stored balances must match the snapshot.",
    hint: "Use one multi-row upsert, then repeat it.",
    solution: "INSERT INTO stock VALUES ('SEAL',4),('BEARING',1) ON CONFLICT(part) DO UPDATE SET qty=excluded.qty; INSERT INTO stock VALUES ('SEAL',4),('BEARING',1) ON CONFLICT(part) DO UPDATE SET qty=excluded.qty; ",
    answer: [["part", "qty"], [["BEARING", 1], ["SEAL", 4]]],
    question: "What does excluded.qty represent?",
    choices: ["Previous balance", "Incoming quantity"],
    correct: 1,
    sandbox: {"setup": "CREATE TABLE stock(part TEXT PRIMARY KEY NOT NULL, qty INTEGER NOT NULL); INSERT INTO stock VALUES ('SEAL',2);", "inspect": "SELECT part,qty FROM stock ORDER BY part"}
  },
  {
    id: "live-view",
    level: "Intermediate",
    module: "Defining and changing data",
    minutes: 10,
    title: "Keep the open-job report current",
    outcome: "Define a view whose rows track changes to its source.",
    context: "Practice on a fresh, disposable SQLite database. Each run starts from the setup shown below.",
    inputs: [["Starting state", ["Object", "Contents"], [["job", "101 Open · 102 Closed"]]]],
    prediction: "If job 101 closes after the view is created, should it still appear?",
    sql: "CREATE VIEW open_jobs AS SELECT id FROM job WHERE status='Open'; UPDATE job SET status='Closed' WHERE id=101;",
    lines: ["Name the filtered SELECT.", "Close the only open job. Reading the view now returns zero rows."],
    expected: [["id"], []],
    mistake: "CREATE TABLE AS SELECT takes a snapshot that becomes stale after later updates.",
    practice: "Create open_jobs with one id column. Reopen job 102. The view should now show both open jobs.",
    hint: "Create the view before changing the job.",
    solution: "CREATE VIEW open_jobs AS SELECT id FROM job WHERE status='Open'; UPDATE job SET status='Open' WHERE id=102;",
    answer: [["id"], [[101], [102]]],
    question: "When is the view’s filter applied?",
    choices: ["When the view is read", "Only at creation"],
    correct: 0,
    sandbox: {"setup": "CREATE TABLE job (id INTEGER PRIMARY KEY, status TEXT NOT NULL DEFAULT 'Open'); INSERT INTO job VALUES (101,'Open'),(102,'Closed');", "inspect": "SELECT id FROM open_jobs ORDER BY id"}
  },
  {
    id: "temporary-review",
    level: "Intermediate",
    module: "Defining and changing data",
    minutes: 10,
    title: "Freeze a review list for this session",
    outcome: "Use a temporary table to preserve a selection while the source changes.",
    context: "Practice on a fresh, disposable SQLite database. Each run starts from the setup shown below.",
    inputs: [["Starting state", ["Object", "Contents"], [["job", "101 Open · 102 Closed"]]]],
    prediction: "Which job numbers were open at the instant the snapshot was taken?",
    sql: "CREATE TEMP TABLE review AS SELECT id FROM job WHERE status='Open'; UPDATE job SET status='Closed' WHERE id=101;",
    lines: ["Copy the selected numbers into a connection-local table.", "Changing the source leaves the copied review list intact."],
    expected: [["id"], [[101]]],
    mistake: "A view would recalculate the list after the status change.",
    practice: "Copy the closed job numbers into a temporary review table. Reopen job 102 afterward. Keep the original review list available.",
    hint: "Run CREATE TEMP TABLE before UPDATE.",
    solution: "CREATE TEMP TABLE review AS SELECT id FROM job WHERE status='Closed'; UPDATE job SET status='Open' WHERE id=102;",
    answer: [["id"], [[102]]],
    question: "When does this temporary table disappear?",
    choices: ["When the source row changes", "When the database connection closes"],
    correct: 1,
    sandbox: {"setup": "CREATE TABLE job (id INTEGER PRIMARY KEY, status TEXT NOT NULL DEFAULT 'Open'); INSERT INTO job VALUES (101,'Open'),(102,'Closed');", "inspect": "SELECT id FROM temp.review ORDER BY id"}
  },
  {
    id: "add-column",
    level: "Intermediate",
    module: "Defining and changing data",
    minutes: 10,
    title: "Migrate existing jobs to a priority field",
    outcome: "Add a required column with a default and backfill one exception.",
    context: "Practice on a fresh, disposable SQLite database. Each run starts from the setup shown below.",
    inputs: [["Starting state", ["Object", "Contents"], [["job", "101 Open · 102 Closed"]]]],
    prediction: "What priority should previously stored jobs show immediately after the change?",
    sql: "ALTER TABLE job ADD COLUMN priority TEXT NOT NULL DEFAULT 'Normal';",
    lines: ["Add a required field and supply the value for existing jobs and future inserts that omit it."],
    expected: [["id", "status", "priority"], [[101, "Open", "Normal"], [102, "Closed", "Normal"]]],
    mistake: "Adding a required column without a usable default fails on this populated SQLite table.",
    practice: "Add priority with the Normal default and set only job 101 to Urgent. Preserve both identifiers and statuses.",
    hint: "Apply the schema change before the filtered update.",
    solution: "ALTER TABLE job ADD COLUMN priority TEXT NOT NULL DEFAULT 'Normal'; UPDATE job SET priority='Urgent' WHERE id=101;",
    answer: [["id", "status", "priority"], [[101, "Open", "Urgent"], [102, "Closed", "Normal"]]],
    question: "Why specify a default in this migration?",
    choices: ["To give existing rows a valid priority", "To remove old rows"],
    correct: 0,
    sandbox: {"setup": "CREATE TABLE job (id INTEGER PRIMARY KEY, status TEXT NOT NULL DEFAULT 'Open'); INSERT INTO job VALUES (101,'Open'),(102,'Closed');", "inspect": "SELECT id,status,priority FROM job ORDER BY id"}
  },
  {
    id: 'transaction-atomicity', level: 'Intermediate', module: 'Transactions and concurrency', minutes: 12,
    title: 'Keep a parts transfer atomic', outcome: 'Commit both sides of a transfer together or roll them both back.',
    context: 'SQLite disposable sandbox. ACID: atomicity makes a unit all-or-nothing; consistency preserves rules; isolation controls concurrent visibility; durability preserves committed results. SQLite output demonstrates only this SQLite run.',
    inputs: [['Starting balances', ['part','qty'], [['SEAL',8],['BEARING',2]]]],
    prediction: 'After moving three seals, what should the two balances be?',
    sql: "BEGIN; UPDATE stock SET qty=qty-3 WHERE part='SEAL'; UPDATE stock SET qty=qty+3 WHERE part='BEARING'; COMMIT;",
    lines: ['BEGIN starts the unit of work. Both changes belong to it. COMMIT makes the transfer a committed result.'],
    expected: [['part','qty'], [['BEARING',5],['SEAL',5]]],
    mistake: 'Independent updates can leave only one side applied if the second operation fails.',
    practice: 'Move two seals from SEAL to BEARING in one transaction and commit both changes.', hint: 'Wrap both filtered updates in BEGIN and COMMIT.',
    solution: "BEGIN; UPDATE stock SET qty=qty-2 WHERE part='SEAL'; UPDATE stock SET qty=qty+2 WHERE part='BEARING'; COMMIT;",
    answer: [['part','qty'], [['BEARING',4],['SEAL',6]]],
    question: 'Which ACID property describes all-or-nothing changes?', choices: ['Atomicity','Durability'], correct: 0,
    sandbox: {setup: "CREATE TABLE stock(part TEXT PRIMARY KEY, qty INTEGER NOT NULL CHECK(qty>=0)); INSERT INTO stock VALUES ('SEAL',8),('BEARING',2);", inspect: 'SELECT part,qty FROM stock ORDER BY part', requiredSequence: ['\\bBEGIN\\b', '\\bCOMMIT\\b'], requirementMessage: 'Use one BEGIN … COMMIT transaction for both sides of the transfer.', assertions: [
      {sql: "SELECT name, type FROM sqlite_master WHERE name='stock' ORDER BY type", rows: [['stock','table']], message: 'Keep stock as a table.'},
      {sql: "SELECT sql FROM sqlite_master WHERE name='stock'", rows: [["CREATE TABLE stock(part TEXT PRIMARY KEY, qty INTEGER NOT NULL CHECK(qty>=0))"]], message: 'Preserve the primary key, NOT NULL, and nonnegative CHECK constraint.'}
    ]}
  },
  {
    id: 'transaction-rollback', level: 'Intermediate', module: 'Transactions and concurrency', minutes: 10,
    title: 'Undo an incomplete transfer', outcome: 'Roll back a transaction when its second operation cannot complete.',
    context: 'SQLite sandbox. A transaction protects a multi-step operation: if a later step fails, ROLLBACK restores the starting state. Validate affected-row counts; SQL Server error and rollback rules require engine-specific testing.',
    inputs: [['Starting balances', ['part','qty'], [['SEAL',5],['BEARING',0]]]],
    prediction: 'What remains after detecting an incomplete second step and rolling back?',
    sql: "BEGIN; UPDATE stock SET qty=qty-2 WHERE part='SEAL'; UPDATE stock SET qty=qty-1 WHERE part='MISSING'; ROLLBACK;",
    lines: ['The first update subtracts two. The second affects no row. Detect the incomplete transfer and roll back.'],
    expected: [['part','qty'], [['BEARING',0],['SEAL',5]]],
    mistake: 'A transaction does not automatically detect a missing target row. Validate that required updates affect exactly one row.',
    practice: 'Subtract one from SEAL, then roll back the incomplete operation. Preserve original balances.', hint: 'Begin, update, then roll back.',
    solution: "BEGIN; UPDATE stock SET qty=qty-1 WHERE part='SEAL'; ROLLBACK;",
    answer: [['part','qty'], [['BEARING',0],['SEAL',5]]],
    question: 'Which command abandons uncommitted changes?', choices: ['COMMIT','ROLLBACK'], correct: 1,
    sandbox: {setup: "CREATE TABLE stock(part TEXT PRIMARY KEY, qty INTEGER NOT NULL CHECK(qty>=0)); INSERT INTO stock VALUES ('SEAL',5),('BEARING',0);", inspect: 'SELECT part,qty FROM stock ORDER BY part', requiredSequence: ['\\bBEGIN\\b', '\\bROLLBACK\\b'], requirementMessage: 'Begin the unit of work and roll it back when the transfer is incomplete.', assertions: [
      {sql: "SELECT name,type FROM sqlite_master WHERE name='stock'", rows: [['stock','table']]}
    ]}
  },
  {
    id: 'transaction-savepoint', level: 'Intermediate', module: 'Transactions and concurrency', minutes: 10,
    title: 'Keep the good work with a savepoint', outcome: 'Undo one optional step while committing the required change.',
    context: 'SQLite sandbox. SAVEPOINT marks a point inside an open transaction. ROLLBACK TO undoes later work and leaves the transaction open; RELEASE removes the marker. It is not an independently committed nested transaction.',
    inputs: [['Starting balances', ['part','qty'], [['SEAL',8],['BEARING',2]]]],
    prediction: 'After rolling back to the savepoint, which adjustments remain?',
    sql: "BEGIN; UPDATE stock SET qty=qty-1 WHERE part='SEAL'; SAVEPOINT optional_adjustment; UPDATE stock SET qty=qty+4 WHERE part='BEARING'; ROLLBACK TO optional_adjustment; RELEASE optional_adjustment; COMMIT;",
    lines: ['Apply required work. Mark a savepoint. Undo the optional adjustment only, release it, and commit.'],
    expected: [['part','qty'], [['BEARING',2],['SEAL',7]]],
    mistake: 'Rolling back the whole transaction also loses the required seal adjustment.',
    practice: 'Subtract two from SEAL. Add five to BEARING after a savepoint, undo that addition, release the savepoint, and commit.', hint: 'Put SAVEPOINT between the required and optional updates.',
    solution: "BEGIN; UPDATE stock SET qty=qty-2 WHERE part='SEAL'; SAVEPOINT optional_adjustment; UPDATE stock SET qty=qty+5 WHERE part='BEARING'; ROLLBACK TO optional_adjustment; RELEASE optional_adjustment; COMMIT;",
    answer: [['part','qty'], [['BEARING',2],['SEAL',6]]],
    question: 'Does ROLLBACK TO finish the surrounding transaction?', choices: ['Yes, it commits it','No, the transaction remains open'], correct: 1,
    sandbox: {setup: "CREATE TABLE stock(part TEXT PRIMARY KEY, qty INTEGER NOT NULL CHECK(qty>=0)); INSERT INTO stock VALUES ('SEAL',8),('BEARING',2);", requiredSequence: ['\\bBEGIN\\b', '\\bSAVEPOINT\\b', '\\bROLLBACK\\s+TO\\b', '\\bRELEASE\\b', '\\bCOMMIT\\b'], requirementMessage: 'Use SAVEPOINT, ROLLBACK TO, RELEASE, and COMMIT in order to preserve required work.', inspect: 'SELECT part,qty FROM stock ORDER BY part', assertions: [
      {sql: "SELECT name,type FROM sqlite_master WHERE name='stock'", rows: [['stock','table']]}
    ]}
  },
  {
    id: 'transaction-isolation', walkthrough: true, level: 'Advanced', module: 'Transactions and concurrency', minutes: 14,
    title: 'Read a stable snapshot', outcome: 'Explain isolation with a labeled two-session walkthrough and compare engine behavior carefully.',
    context: 'Two-session walkthrough (conceptual; not executed). Session A reads quantity 8. Session B changes it to 6 and commits. A reads again. Depending on engine, isolation level, and snapshot rules, A may see a stable prior version, a newer commit, or a wait. SQLite output cannot establish SQL Server behavior. SQL Server READ_COMMITTED_SNAPSHOT and SNAPSHOT have distinct scope and conflict rules.',
    inputs: [['Session A — conceptual', ['Step','Action'], [['1','BEGIN; SELECT qty FROM stock WHERE part=\'SEAL\'; → 8'],['3','SELECT again; depends on configured isolation'],['4','COMMIT;']]]],
    prediction: 'Can single-connection SQLite output prove which value Session A sees on SQL Server?',
    sql: "-- Conceptual two-session walkthrough only.\n-- A: BEGIN; SELECT qty FROM stock WHERE part='SEAL';\n-- B: UPDATE stock SET qty=qty-2 WHERE part='SEAL'; COMMIT;\n-- A: SELECT qty FROM stock WHERE part='SEAL'; COMMIT;",
    lines: ['Isolation defines which concurrent changes a transaction can observe.', 'Read committed commonly prevents dirty reads but can allow later statements to see newer commits.', 'Snapshot modes can provide a transaction-consistent versioned view.', 'Check target-engine documentation and configuration; do not infer behavior from SQLite.'],
    expected: [['Claim','Supported here?'], [['Describe a two-session schedule','Yes, conceptually'],['Prove SQL Server row-versioning output','No']]],
    mistake: 'Sequential statements in one fresh SQLite connection do not create overlapping sessions.',
    practice: 'Write a two-session schedule in comments, label A and B, mark commits, and qualify visibility by isolation.', hint: 'This is conceptual; keep vendor-specific outcomes qualified.',
    solution: "-- A: BEGIN; SELECT qty FROM stock WHERE part='SEAL';\n-- B: UPDATE stock SET qty=qty-2 WHERE part='SEAL'; COMMIT;\n-- A: SELECT qty FROM stock WHERE part='SEAL'; COMMIT;",
    answer: [['Claim','Evidence'], [['Two labeled sessions','Schedule names A and B'],['Engine-specific visibility','Qualified, not inferred from SQLite']]],
    question: "Session A reads 8. Session B commits 6. What does A’s second read see under SQL Server READ COMMITTED with READ_COMMITTED_SNAPSHOT ON, compared with SNAPSHOT in the same transaction?", choices: ["6 under both modes","6 under statement-level versioning and 8 under transaction-level SNAPSHOT","8 under both modes"], correct: 1
  },
  {
    id: 'transaction-locking', walkthrough: true, level: 'Advanced', module: 'Transactions and concurrency', minutes: 14,
    title: 'Reason about locks, waits, and deadlocks', outcome: 'Identify a blocking wait, a deadlock cycle, and a safe retry boundary.',
    context: 'Two-session walkthrough (conceptual; not executed). Blocking occurs when a session waits for a resource held incompatibly by another. A deadlock is a cycle of waits; an engine selects a victim. SQLite has different database-file locking behavior. SQL Server lock modes, resources, escalation, and deadlock detection depend on workload and configuration. SQLite output is not evidence of SQL Server locking.',
    inputs: [['Two-session schedule', ['Session','Action'], [['A','BEGIN; update row 1; hold transaction'],['B','BEGIN; update row 1; waits (blocking)'],['A','COMMIT; B can continue'],['A then B','Opposite resource order can form a deadlock cycle']]]],
    prediction: 'Does a single-session SQLite run demonstrate SQL Server row-lock blocking?',
    sql: '-- Conceptual schedule: A locks row 1 then requests row 2.\n-- B locks row 2 then requests row 1.\n-- A and B now form a wait cycle; an engine may choose a victim.',
    lines: ['Blocking is a wait caused by incompatible resource ownership.', 'A deadlock requires a cycle; duration alone is not a deadlock.', 'Keep transactions short and access shared resources in a consistent order.', 'After a deadlock victim error, retry the whole safe unit with bounded backoff when appropriate.'],
    expected: [['Term','Meaning'], [['Blocking','A session waits for a resource'],['Deadlock','A cycle of waits is broken by a victim choice'],['Retry','Repeat the complete safe unit after cleanup']]],
    mistake: 'Retrying only the last statement can violate invariants; retry the whole unit after cleanup.',
    practice: 'Annotate the schedule to mark the wait, cycle, and retry boundary.', hint: 'Retry the transaction boundary, not an isolated statement.',
    solution: '-- A: BEGIN; UPDATE item SET value=value+1 WHERE id=1;\n-- B: BEGIN; UPDATE item SET value=value+1 WHERE id=2;\n-- A requests id=2 (waits on B); B requests id=1 (cycle).\n-- Engine aborts a victim; clean up, then retry the complete safe unit with bounded backoff.',
    answer: [['Checkpoint','Required evidence'], [['Wait','One session waits on another resource'],['Cycle','A waits for B and B waits for A'],['Retry','Whole transaction after cleanup']]],
    question: "A holds row 1 and waits for row 2. B holds row 2 and requests row 1. If SQL Server rolls back B as the deadlock victim, what should B retry?", choices: ["Only the update to row 1","Both updates as one transaction after bounded backoff","Wait for A while retaining its original locks"], correct: 1
  },
  {
    id: 'transaction-retry', level: 'Advanced', module: 'Transactions and concurrency', minutes: 12,
    title: 'Retry a complete idempotent unit', outcome: 'Make a retried inventory snapshot safe and distinguish snapshots from additive movements.',
    context: 'Runnable SQLite example in a fresh disposable database. Transient failures may be retryable in their engines. SQLite output proves only that this upsert can be repeated safely for a snapshot. For additive movements, use a unique movement/event key and an atomic insert-once policy; do not confuse a snapshot with a delta.',
    inputs: [['Current stock snapshot', ['part','qty'], [['SEAL',2]]]],
    prediction: 'If the same snapshot is applied twice, should final SEAL quantity be 4 or 6?',
    sql: "INSERT INTO stock VALUES ('SEAL',4),('BEARING',1) ON CONFLICT(part) DO UPDATE SET qty=excluded.qty; INSERT INTO stock VALUES ('SEAL',4),('BEARING',1) ON CONFLICT(part) DO UPDATE SET qty=excluded.qty;",
    lines: ['Apply a replacement snapshot. Repeat it as if the caller retried. Values remain the same because assignment is idempotent.'],
    expected: [['part','qty'], [['BEARING',1],['SEAL',4]]],
    mistake: 'Adding excluded.qty on conflict counts the same retried snapshot twice.',
    practice: 'Apply the SEAL 3 and BEARING 2 snapshot twice. Preserve those final quantities.', hint: 'Upsert the incoming values and repeat the same statement.',
    solution: "INSERT INTO stock VALUES ('SEAL',3),('BEARING',2) ON CONFLICT(part) DO UPDATE SET qty=excluded.qty; INSERT INTO stock VALUES ('SEAL',3),('BEARING',2) ON CONFLICT(part) DO UPDATE SET qty=excluded.qty;",
    answer: [['part','qty'], [['BEARING',2],['SEAL',3]]],
    question: 'Why is this snapshot retry safe?', choices: ['It replaces each keyed value with the same incoming value','It adds the incoming value on every attempt'], correct: 0,
    sandbox: {setup: "CREATE TABLE stock(part TEXT PRIMARY KEY NOT NULL, qty INTEGER NOT NULL CHECK(qty>=0)); INSERT INTO stock VALUES ('SEAL',2);", inspect: 'SELECT part,qty FROM stock ORDER BY part'}
  },
  {
    id: 'tsql-batch-variables', walkthrough: true, level: 'Advanced',
    module: 'SQL Server and T-SQL', minutes: 8,
    walkthroughLabel: 'SQL Server · SSMS or sqlcmd · inventory quantities supplied in the script',
    title: 'Carry a stock quantity through a T-SQL batch',
    outcome: 'Declare a local variable, update its value, and identify where its scope ends.',
    context: 'A storekeeper starts with eight seals and issues three. Trace this script in one query window. SSMS or sqlcmd sends each group of statements between GO separators to SQL Server as a batch.',
    inputs: [['Stock movement', ['Part','Opening quantity','Issued quantity'], [['SEAL',8,3]]]],
    sql: 'DECLARE @on_hand int = 8;\nSET @on_hand = @on_hand - 3;\nSELECT @on_hand AS remaining;\nGO\nSELECT @on_hand AS carried_forward;',
    lines: ['DECLARE gives the variable its type and starting value. SET subtracts three. The first SELECT returns one row with remaining = 5.',
      'The semicolons finish individual statements. GO tells the client to submit the batch. The next SELECT starts a new batch and fails because @on_hand has no declaration there.'],
    question: 'The second SELECT must use the quantity calculated above, including any change to the issued quantity. Which edit achieves that?',
    choices: ['Declare @on_hand as int after GO and leave it unassigned.', 'Move GO below the second SELECT so both reads share the declaration.', 'Keep GO and reconnect to the same database before the second SELECT.'],
    correct: 1, retryHint: 'Find the batch containing the declaration. Both reads need access to the calculated value.'
  },
  {
    "id": "tsql-procedure-function",
    "walkthrough": true,
    "level": "Advanced",
    "module": "SQL Server and T-SQL",
    "minutes": 8,
    "walkthroughLabel": "SQL Server 2022 · illustrative work-order fixture · walkthrough",
    "title": "Choose a function or a stored procedure",
    "outcome": "Choose a SQL interface for a reusable calculation and for a change to a work order.",
    "context": "A repair report needs a cost in cents for each labor line. Separately, a planner needs to put one open work order on hold. Predict which task changes a stored row.",
    "inputs": [
      [
        "Illustrative fixture",
        [
          "Source",
          "Starting values"
        ],
        [
          [
            "Labor line",
            "3 hours at 2500 cents per hour"
          ],
          [
            "dbo.Job",
            "id 101, status Open"
          ]
        ]
      ]
    ],
    "sql": "CREATE FUNCTION dbo.LaborCents(@hours int, @rate int)\nRETURNS bigint\nAS\nBEGIN\n    RETURN CAST(@hours AS bigint) * @rate;\nEND;\nGO\nCREATE PROCEDURE dbo.HoldJob @id int\nAS\nBEGIN\n    UPDATE dbo.Job SET status = 'Held'\n    WHERE id = @id AND status = 'Open';\nEND;\nGO\nSELECT dbo.LaborCents(3, 2500) AS labor_cents;\nEXEC dbo.HoldJob @id = 101;\nSELECT status FROM dbo.Job WHERE id = 101;",
    "lines": [
      "The scalar function supplies one value to SELECT. The predicted labor_cents value is 7500. Calling it leaves the work order open.",
      "EXEC invokes the procedure. Its UPDATE matches the open job, so the final SELECT returns Held. A second call matches zero open rows."
    ],
    "question": "A report must calculate reorder quantity for each part. A buyer then approves a purchase and records it. Which design fits both requirements?",
    "choices": [
      "Use a procedure inside each SELECT expression and a scalar function to insert the approval.",
      "Use a scalar function in the report and call a procedure to record the approval.",
      "Use a scalar function for both tasks and insert the approval inside its RETURN expression."
    ],
    "correct": 1,
    "retryHint": "Trace which caller needs a value in SELECT and which caller needs to change stored data."
  },
  {
    id: 'reconcile-labor', level: 'Advanced', minutes: 18,
    title: 'Why did joining work orders, activities and labor double my total?',
    outcome: 'Identify the multiplying join and reconcile booked hours to their source.',
    context: 'An activity is a task within an order. A booking records labor on one task. We want hours per order: each booking should contribute exactly once. Order 101 has two activities and two bookings.',
    inputs: [['Activities', ['Order','Activity'],[[101,10],[101,20]]],['Bookings',['Booking','Order','Activity','Hours'],[[1,101,10,2],[2,101,20,1]]]],
    prediction: 'Join each activity to bookings on order number alone. How many pairs reach SUM?',
    pairs: [['Activity','Booking','Hours','Composite-key match'],[[10,1,2,'Keep'],[10,2,1,'Exclude'],[20,1,2,'Exclude'],[20,2,1,'Keep']]],
    sql: 'SELECT e.EVT_CODE, SUM(b.BOO_HOURS) AS booked_hours\nFROM R5EVENTS AS e\nJOIN R5ACTIVITIES AS a ON a.ACT_EVENT = e.EVT_CODE\nJOIN R5BOOKEDHOURS AS b ON b.BOO_EVENT = a.ACT_EVENT\n AND b.BOO_ACT = a.ACT_ACT\nWHERE e.EVT_CODE = 101\nGROUP BY e.EVT_CODE',
    lines: ['SELECT names the order and measure in hours.', 'FROM starts with the header; the first JOIN expands it to two tasks.', 'The booking JOIN first matches the order. Without the activity predicate it produces four pairs and six hours.', 'AND matches the activity as well. The two crossed pairs disappear.', 'WHERE scopes the investigation to order 101; GROUP BY produces one order total.'],
    expected: [['EVT_CODE','booked_hours'],[[101,3]]],
    mistake: 'SUM(DISTINCT BOO_HOURS) happens to give three here. A second genuine two-hour booking would disappear. Reconcile by summing the booking rows directly for order 101.',
    practice: 'For order 102, return the order, activity, and total booked_hours per activity. Use the booking rows as your independent control.',
    hint: 'Group R5BOOKEDHOURS by BOO_EVENT and BOO_ACT. Name the sum booked_hours.',
    solution: 'SELECT BOO_EVENT, BOO_ACT, SUM(BOO_HOURS) AS booked_hours FROM R5BOOKEDHOURS WHERE BOO_EVENT = 102 GROUP BY BOO_EVENT, BOO_ACT ORDER BY BOO_ACT',
    answer: [['BOO_EVENT','BOO_ACT','booked_hours'],[[102,10,5]]],
    question: 'How would you include planned activities with no booking?', choices: ['Start from activities and left join bookings on both key columns.', 'Count distinct hour values after an inner join.'], correct: 0
  },
  {
    "id": "window-share",
    "title": "Keep each booking beside its trade total",
    "level": "Advanced",
    "module": "Ordered analytics",
    "minutes": 10,
    "outcome": "Return each id and its trade’s booking count as bookings, ordered by id.",
    "context": "Each booking keeps its id. The two M rows share the same five-hour total.",
    "inputs": [
      [
        "Fixture",
        [
          "Definition and starting rows"
        ],
        [
          [
            "CREATE TABLE booking(id,trade,hours); INSERT INTO booking VALUES (1,'M',2),(2,'M',3),(3,'E',4);"
          ]
        ]
      ]
    ],
    "prediction": "Trace the example against the fixture. Which values will it return?",
    "sql": "SELECT id,hours,SUM(hours) OVER(PARTITION BY trade) AS trade_hours FROM booking ORDER BY id",
    "lines": [
      "Each booking keeps its id. The two M rows share the same five-hour total."
    ],
    "expected": [
      [
        "id",
        "hours",
        "trade_hours"
      ],
      [
        [
          1,
          2,
          5
        ],
        [
          2,
          3,
          5
        ],
        [
          3,
          4,
          4
        ]
      ]
    ],
    "mistake": "Yes, every partition produces one row.",
    "practice": "Return each id and its trade’s booking count as bookings, ordered by id.",
    "hint": "Each booking keeps its id. The two M rows share the same five-hour total.",
    "solution": "SELECT id,COUNT(*) OVER(PARTITION BY trade) AS bookings FROM booking ORDER BY id",
    "answer": [
      [
        "id",
        "bookings"
      ],
      [
        [
          1,
          2
        ],
        [
          2,
          2
        ],
        [
          3,
          1
        ]
      ]
    ],
    "question": "Does PARTITION BY combine the two M rows into one?",
    "choices": [
      "No, the window preserves each input row.",
      "Yes, every partition produces one row."
    ],
    "correct": 0,
    "sandbox": {
      "setup": "CREATE TABLE booking(id,trade,hours); INSERT INTO booking VALUES (1,'M',2),(2,'M',3),(3,'E',4);",
      "readResult": true
    }
  },
  {
    "id": "calendar-frame",
    "title": "Average readings over calendar days",
    "level": "Advanced",
    "module": "Ordered analytics",
    "minutes": 10,
    "outcome": "Return id and total7 over the current day and six preceding calendar days. Order by id.",
    "context": "Day 1 is outside the frame for day 8. Day 8 is still in the frame for day 9.",
    "inputs": [
      [
        "Fixture",
        [
          "Definition and starting rows"
        ],
        [
          [
            "CREATE TABLE reading(id,day_no,value); INSERT INTO reading VALUES (1,1,10),(2,8,20),(3,9,40);"
          ]
        ]
      ]
    ],
    "prediction": "Trace the example against the fixture. Which values will it return?",
    "sql": "SELECT id,AVG(value) OVER(ORDER BY day_no RANGE BETWEEN 6 PRECEDING AND CURRENT ROW) AS mean7 FROM reading ORDER BY id",
    "lines": [
      "Day 1 is outside the frame for day 8. Day 8 is still in the frame for day 9."
    ],
    "expected": [
      [
        "id",
        "mean7"
      ],
      [
        [
          1,
          10
        ],
        [
          2,
          20
        ],
        [
          3,
          30
        ]
      ]
    ],
    "mistake": "Seven preceding records.",
    "practice": "Return id and total7 over the current day and six preceding calendar days. Order by id.",
    "hint": "Day 1 is outside the frame for day 8. Day 8 is still in the frame for day 9.",
    "solution": "SELECT id,SUM(value) OVER(ORDER BY day_no RANGE BETWEEN 6 PRECEDING AND CURRENT ROW) AS total7 FROM reading ORDER BY id",
    "answer": [
      [
        "id",
        "total7"
      ],
      [
        [
          1,
          10
        ],
        [
          2,
          20
        ],
        [
          3,
          60
        ]
      ]
    ],
    "question": "What defines this frame?",
    "choices": [
      "Seven preceding records.",
      "Distance between day numbers."
    ],
    "correct": 1,
    "sandbox": {
      "setup": "CREATE TABLE reading(id,day_no,value); INSERT INTO reading VALUES (1,1,10),(2,8,20),(3,9,40);",
      "readResult": true
    }
  },
  {
    "id": "period-coverage",
    "title": "Compare equivalent reporting windows",
    "level": "Advanced",
    "module": "Ordered analytics",
    "minutes": 10,
    "outcome": "Exclude partial periods before computing unit_change against the preceding complete period. Return id and unit_change.",
    "context": "A complete comparison covers 30 days in this fixture. LAG has no prior value for the first qualifying period.",
    "inputs": [
      [
        "Fixture",
        [
          "Definition and starting rows"
        ],
        [
          [
            "CREATE TABLE period(id,days,units); INSERT INTO period VALUES (1,30,60),(2,30,90),(3,10,50);"
          ]
        ]
      ]
    ],
    "prediction": "Trace the example against the fixture. Which values will it return?",
    "sql": "SELECT id,units FROM period WHERE days=30 ORDER BY id",
    "lines": [
      "A complete comparison covers 30 days in this fixture. LAG has no prior value for the first qualifying period."
    ],
    "expected": [
      [
        "id",
        "units"
      ],
      [
        [
          1,
          60
        ],
        [
          2,
          90
        ]
      ]
    ],
    "mistake": "A zero increase.",
    "practice": "Exclude partial periods before computing unit_change against the preceding complete period. Return id and unit_change.",
    "hint": "A complete comparison covers 30 days in this fixture. LAG has no prior value for the first qualifying period.",
    "solution": "SELECT id,units-LAG(units) OVER(ORDER BY id) AS unit_change FROM period WHERE days=30 ORDER BY id",
    "answer": [
      [
        "id",
        "unit_change"
      ],
      [
        [
          1,
          null
        ],
        [
          2,
          30
        ]
      ]
    ],
    "question": "What does the first change represent?",
    "choices": [
      "No prior complete period is available.",
      "A zero increase."
    ],
    "correct": 0,
    "sandbox": {
      "setup": "CREATE TABLE period(id,days,units); INSERT INTO period VALUES (1,30,60),(2,30,90),(3,10,50);",
      "readResult": true
    }
  },
  {
    "id": "merged-downtime",
    "title": "Count overlapping outage minutes once",
    "level": "Advanced",
    "module": "Reliability",
    "minutes": 10,
    "outcome": "Within minute slots 0 through 9, count distinct unavailable minutes as down_minutes. Each outage includes its start and excludes its end.",
    "context": "The first two incidents overlap for two minutes. A count of incidents cannot measure elapsed downtime.",
    "inputs": [
      [
        "Fixture",
        [
          "Definition and starting rows"
        ],
        [
          [
            "CREATE TABLE outage(id,start_min,end_min); INSERT INTO outage VALUES (1,0,4),(2,2,5),(3,8,10);"
          ]
        ]
      ]
    ],
    "prediction": "Trace the example against the fixture. Which values will it return?",
    "sql": "SELECT COUNT(*) AS incidents FROM outage",
    "lines": [
      "The first two incidents overlap for two minutes. A count of incidents cannot measure elapsed downtime."
    ],
    "expected": [
      [
        "incidents"
      ],
      [
        [
          3
        ]
      ]
    ],
    "mistake": "Once per incident.",
    "practice": "Within minute slots 0 through 9, count distinct unavailable minutes as down_minutes. Each outage includes its start and excludes its end.",
    "hint": "The first two incidents overlap for two minutes. A count of incidents cannot measure elapsed downtime.",
    "solution": "SELECT COUNT(DISTINCT t.n) AS down_minutes FROM (SELECT 0 n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) t JOIN outage o ON t.n>=o.start_min AND t.n<o.end_min",
    "answer": [
      [
        "down_minutes"
      ],
      [
        [
          7
        ]
      ]
    ],
    "question": "How often should minute 3 contribute?",
    "choices": [
      "Once per incident.",
      "Once, even with two active incidents."
    ],
    "correct": 1,
    "sandbox": {
      "setup": "CREATE TABLE outage(id,start_min,end_min); INSERT INTO outage VALUES (1,0,4),(2,2,5),(3,8,10);",
      "readResult": true
    }
  },
  {
    "id": "reliability-exposure",
    "title": "Compute MTBF and MTTR",
    "level": "Advanced",
    "module": "Reliability",
    "minutes": 10,
    "outcome": "Return id and mean repair hours per completed repair as mttr_hours. A zero denominator gives NULL. Order by id.",
    "context": "The operating exposure excludes downtime. Failed events and completed repairs have separate denominators.",
    "inputs": [
      [
        "Fixture",
        [
          "Definition and starting rows"
        ],
        [
          [
            "CREATE TABLE asset(id,operating_hours,failures,repair_hours,repairs); INSERT INTO asset VALUES (1,120,3,8,2),(2,60,0,0,0);"
          ]
        ]
      ]
    ],
    "prediction": "Trace the example against the fixture. Which values will it return?",
    "sql": "SELECT id,1.0*operating_hours/NULLIF(failures,0) AS mtbf_hours FROM asset ORDER BY id",
    "lines": [
      "The operating exposure excludes downtime. Failed events and completed repairs have separate denominators."
    ],
    "expected": [
      [
        "id",
        "mtbf_hours"
      ],
      [
        [
          1,
          40
        ],
        [
          2,
          null
        ]
      ]
    ],
    "mistake": "All assets in service.",
    "practice": "Return id and mean repair hours per completed repair as mttr_hours. A zero denominator gives NULL. Order by id.",
    "hint": "The operating exposure excludes downtime. Failed events and completed repairs have separate denominators.",
    "solution": "SELECT id,1.0*repair_hours/NULLIF(repairs,0) AS mttr_hours FROM asset ORDER BY id",
    "answer": [
      [
        "id",
        "mttr_hours"
      ],
      [
        [
          1,
          4
        ],
        [
          2,
          null
        ]
      ]
    ],
    "question": "Which population belongs under repair duration?",
    "choices": [
      "Completed repairs.",
      "All assets in service."
    ],
    "correct": 0,
    "sandbox": {
      "setup": "CREATE TABLE asset(id,operating_hours,failures,repair_hours,repairs); INSERT INTO asset VALUES (1,120,3,8,2),(2,60,0,0,0);",
      "readResult": true
    }
  },
  {
    "id": "stale-write",
    "title": "Preserve a competing edit",
    "level": "Advanced",
    "module": "Transactions and concurrency",
    "minutes": 10,
    "outcome": "An editor loaded version 1 of both jobs. Identify the rows still eligible for an UPDATE guarded by that version. Return id, status and version in id order.",
    "context": "The version increments on every accepted edit. In a real update, test id and expected version in the same UPDATE, increment version, and treat zero affected rows as a conflict.",
    "inputs": [
      [
        "Fixture",
        [
          "Definition and starting rows"
        ],
        [
          [
            "CREATE TABLE job(id,status,version); INSERT INTO job VALUES (1,'Held',2),(2,'Open',1);"
          ]
        ]
      ]
    ],
    "prediction": "Trace the example against the fixture. Which values will it return?",
    "sql": "SELECT id,status,version FROM job ORDER BY id",
    "lines": [
      "The version increments on every accepted edit. In a real update, test id and expected version in the same UPDATE, increment version, and treat zero affected rows as a conflict."
    ],
    "expected": [
      [
        "id",
        "status",
        "version"
      ],
      [
        [
          1,
          "Held",
          2
        ],
        [
          2,
          "Open",
          1
        ]
      ]
    ],
    "mistake": "Overwrite with the older draft.",
    "practice": "An editor loaded version 1 of both jobs. Identify the rows still eligible for an UPDATE guarded by that version. Return id, status and version in id order.",
    "hint": "The version increments on every accepted edit. In a real update, test id and expected version in the same UPDATE, increment version, and treat zero affected rows as a conflict.",
    "solution": "SELECT id,status,version FROM job WHERE version=1 ORDER BY id",
    "answer": [
      [
        "id",
        "status",
        "version"
      ],
      [
        [
          2,
          "Open",
          1
        ]
      ]
    ],
    "question": "How should the application handle an outdated version?",
    "choices": [
      "Overwrite with the older draft.",
      "Reload and resolve the competing edits."
    ],
    "correct": 1,
    "sandbox": {
      "setup": "CREATE TABLE job(id,status,version); INSERT INTO job VALUES (1,'Held',2),(2,'Open',1);",
      "readResult": true
    }
  },
  {
    "id": "scalar-baseline",
    "title": "Compare bookings with a scalar baseline",
    "level": "Advanced",
    "module": "Subqueries",
    "minutes": 10,
    "outcome": "Return id and hours for bookings above the overall average, ordered by id.",
    "context": "The aggregate produces one baseline from all three rows. Compare each booking against that one value.",
    "inputs": [
      [
        "Fixture",
        [
          "Definition and starting rows"
        ],
        [
          [
            "CREATE TABLE booking(id,hours); INSERT INTO booking VALUES (1,2),(2,4),(3,9);"
          ]
        ]
      ]
    ],
    "prediction": "Trace the example against the fixture. Which values will it return?",
    "sql": "SELECT AVG(hours) AS mean_hours FROM booking",
    "lines": [
      "The aggregate produces one baseline from all three rows. Compare each booking against that one value."
    ],
    "expected": [
      [
        "mean_hours"
      ],
      [
        [
          5
        ]
      ]
    ],
    "mistake": "One mean per booking.",
    "practice": "Return id and hours for bookings above the overall average, ordered by id.",
    "hint": "The aggregate produces one baseline from all three rows. Compare each booking against that one value.",
    "solution": "SELECT id,hours FROM booking WHERE hours>(SELECT AVG(hours) FROM booking) ORDER BY id",
    "answer": [
      [
        "id",
        "hours"
      ],
      [
        [
          3,
          9
        ]
      ]
    ],
    "question": "How many values does this aggregate baseline return?",
    "choices": [
      "One overall mean.",
      "One mean per booking."
    ],
    "correct": 0,
    "sandbox": {
      "setup": "CREATE TABLE booking(id,hours); INSERT INTO booking VALUES (1,2),(2,4),(3,9);",
      "readResult": true
    }
  },
  {
    "id": "anti-null",
    "title": "Find assets with no job",
    "level": "Advanced",
    "module": "Subqueries",
    "minutes": 10,
    "outcome": "Return each asset id without a matching job, ordered by id. An unassigned job has NULL asset_id.",
    "context": "The unassigned job matches no asset. A correlated existence test considers only actual matches.",
    "inputs": [
      [
        "Fixture",
        [
          "Definition and starting rows"
        ],
        [
          [
            "CREATE TABLE asset(id); INSERT INTO asset VALUES (1),(2),(3); CREATE TABLE job(asset_id); INSERT INTO job VALUES(1),(NULL);"
          ]
        ]
      ]
    ],
    "prediction": "Trace the example against the fixture. Which values will it return?",
    "sql": "SELECT id FROM asset WHERE EXISTS (SELECT 1 FROM job WHERE job.asset_id=asset.id) ORDER BY id",
    "lines": [
      "The unassigned job matches no asset. A correlated existence test considers only actual matches."
    ],
    "expected": [
      [
        "id"
      ],
      [
        [
          1
        ]
      ]
    ],
    "mistake": "NULL matches every asset id.",
    "practice": "Return each asset id without a matching job, ordered by id. An unassigned job has NULL asset_id.",
    "hint": "The unassigned job matches no asset. A correlated existence test considers only actual matches.",
    "solution": "SELECT id FROM asset WHERE NOT EXISTS (SELECT 1 FROM job WHERE job.asset_id=asset.id) ORDER BY id",
    "answer": [
      [
        "id"
      ],
      [
        [
          2
        ],
        [
          3
        ]
      ]
    ],
    "question": "Why avoid NOT IN here?",
    "choices": [
      "NULL matches every asset id.",
      "A NULL in the list can make the comparison unknown."
    ],
    "correct": 1,
    "sandbox": {
      "setup": "CREATE TABLE asset(id); INSERT INTO asset VALUES (1),(2),(3); CREATE TABLE job(asset_id); INSERT INTO job VALUES(1),(NULL);",
      "readResult": true
    }
  },
  {
    "id": "hierarchy-paths",
    "title": "Count shared descendants once",
    "level": "Advanced",
    "module": "Hierarchies",
    "minutes": 10,
    "outcome": "Return distinct descendants of A as node, in name order. Exclude the root even when a cycle leads back to it.",
    "context": "The two routes to D reach one asset. Tracking only node identity with UNION also stops the return to A from starting another pass.",
    "inputs": [
      [
        "Fixture",
        [
          "Definition and starting rows"
        ],
        [
          [
            "CREATE TABLE edge(parent,child); INSERT INTO edge VALUES ('A','B'),('A','C'),('B','D'),('C','D'),('D','A');"
          ]
        ]
      ]
    ],
    "prediction": "Trace the example against the fixture. Which values will it return?",
    "sql": "SELECT child FROM edge WHERE parent='A' ORDER BY child",
    "lines": [
      "The two routes to D reach one asset. Tracking only node identity with UNION also stops the return to A from starting another pass."
    ],
    "expected": [
      [
        "child"
      ],
      [
        [
          "B"
        ],
        [
          "C"
        ]
      ]
    ],
    "mistake": "The entire route string.",
    "practice": "Return distinct descendants of A as node, in name order. Exclude the root even when a cycle leads back to it.",
    "hint": "The two routes to D reach one asset. Tracking only node identity with UNION also stops the return to A from starting another pass.",
    "solution": "WITH RECURSIVE reachable(node) AS (VALUES('A') UNION SELECT e.child FROM edge e JOIN reachable r ON e.parent=r.node) SELECT node FROM reachable WHERE node<>'A' ORDER BY node",
    "answer": [
      [
        "node"
      ],
      [
        [
          "B"
        ],
        [
          "C"
        ],
        [
          "D"
        ]
      ]
    ],
    "question": "What should be deduplicated for this question?",
    "choices": [
      "The reachable node identity.",
      "The entire route string."
    ],
    "correct": 0,
    "sandbox": {
      "setup": "CREATE TABLE edge(parent,child); INSERT INTO edge VALUES ('A','B'),('A','C'),('B','D'),('C','D'),('D','A');",
      "readResult": true
    }
  },
  {
    "id": "trigger-sets",
    "title": "Summarize every inserted receipt",
    "level": "Advanced",
    "module": "SQL Server and T-SQL",
    "minutes": 8,
    "outcome": "Choose a stock update that aggregates every inserted line by part.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "One INSERT adds (P1,2), (P1,3), (P2,4). The trigger must increase each part’s balance once.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which source should feed the stock update?",
    "choices": [
      "Read one part and quantity into scalar variables.",
      "Group inserted by part and sum quantity before joining to stock.",
      "Add the statement row count to every part."
    ],
    "correct": 1,
    "retryHint": "The deltas are P1 +5 and P2 +4. One trigger invocation can contain all three rows.",
    "explanation": "The deltas are P1 +5 and P2 +4. One trigger invocation can contain all three rows."
  },
  {
    "id": "catch-state",
    "title": "Recover from an uncommittable transaction",
    "level": "Advanced",
    "module": "SQL Server and T-SQL",
    "minutes": 8,
    "outcome": "Choose a rollback and error propagation strategy for an uncommittable transaction.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "A receipt and its ledger entry form one transaction. Control reaches CATCH with XACT_STATE() = -1.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "How should this procedure, which owns the transaction, leave CATCH?",
    "choices": [
      "Commit the receipt and retry only the ledger insert.",
      "Roll back to a savepoint and continue writing.",
      "Roll back the whole transaction and THROW the error."
    ],
    "correct": 2,
    "retryHint": "A state of -1 permits a full rollback. Once rolled back, the caller can decide whether the whole operation is retryable.",
    "explanation": "A state of -1 permits a full rollback. Once rolled back, the caller can decide whether the whole operation is retryable."
  },
  {
    "id": "dynamic-values",
    "title": "Bind a value in dynamic SQL",
    "level": "Advanced",
    "module": "SQL Server and T-SQL",
    "minutes": 8,
    "outcome": "Distinguish an approved identifier from a bound input value.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "A report accepts an organization value and a sort column. The product permits only DueDate or JobId as the sort key.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "How should the report build its statement?",
    "choices": [
      "Map the sort choice to an approved column and bind the organization with sp_executesql.",
      "Pass the column name as a value parameter in ORDER BY @column.",
      "Concatenate both inputs after removing spaces."
    ],
    "correct": 0,
    "retryHint": "Parameters carry data values. Map identifiers to known SQL fragments before inserting those fragments into statement text.",
    "explanation": "Parameters carry data values. Map identifiers to known SQL fragments before inserting those fragments into statement text."
  },
  {
    "id": "dependency-evidence",
    "title": "Trace an object dependency",
    "level": "Advanced",
    "module": "SQL Server and T-SQL",
    "minutes": 8,
    "outcome": "Classify declared, observed and unverified object dependencies.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "A catalog entry connects report_view to job. A captured query reads stock. A comment mentions old_stock.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which inventory preserves the strength of each observation?",
    "choices": [
      "Mark all three names as declared dependencies.",
      "Record a declared dependency, an observed read, and an unverified mention respectively.",
      "Treat the comment as proof that old_stock can be dropped."
    ],
    "correct": 1,
    "retryHint": "Catalog metadata and an observed statement answer different questions. Neither establishes exhaustive use by every external client.",
    "explanation": "Catalog metadata and an observed statement answer different questions. Neither establishes exhaustive use by every external client."
  },
  {
    "id": "plan-rows",
    "title": "Find the first unexpected row count",
    "level": "Advanced",
    "module": "Performance and debugging",
    "minutes": 8,
    "outcome": "Locate the join that first multiplies rows in a plan.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "Illustrative actual plan: job filter emits 12 rows as expected. Joining activities emits 480 where the report expects 24. The final aggregate emits 12.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which operation should you investigate first?",
    "choices": [
      "Remove the final aggregate because it returns fewer rows.",
      "Add an index to every column projected by SELECT.",
      "Inspect the activity join keys and matching rows."
    ],
    "correct": 2,
    "retryHint": "Aggregation hides the expanded intermediate rows. Check organization and activity grain at the first unexpected expansion.",
    "explanation": "Aggregation hides the expanded intermediate rows. Check organization and activity grain at the first unexpected expansion."
  },
  {
    "id": "index-order",
    "title": "Choose an index for a time window",
    "level": "Advanced",
    "module": "Performance and debugging",
    "minutes": 8,
    "outcome": "Order index keys for an equality filter followed by a date range.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "A large work-order table is filtered by Org = @org and DueAt >= @start AND DueAt < @end. Each organization has a long history.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which candidate deserves a measured trial?",
    "choices": [
      "An index keyed by (Org, DueAt).",
      "An index keyed only by the displayed description.",
      "An index on the status text because it is short."
    ],
    "correct": 0,
    "retryHint": "An equality prefix followed by the range key places the requested interval together. Verify the chosen access path and logical reads.",
    "explanation": "An equality prefix followed by the range key places the requested interval together. Verify the chosen access path and logical reads."
  },
  {
    "id": "statistics-estimates",
    "title": "Locate an estimation error",
    "level": "Advanced",
    "module": "Performance and debugging",
    "minutes": 8,
    "outcome": "Locate the first estimate error and identify statistics to inspect.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "Illustrative actual plan, one execution per operator: site filter estimated 10 rows and returned 12000. The next join estimated 20 and returned 24000.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Where should diagnosis start?",
    "choices": [
      "Multiply the final report total by 1200.",
      "Inspect statistics and value distribution at the site filter.",
      "Conclude that the join algorithm is always unsuitable."
    ],
    "correct": 1,
    "retryHint": "The 1200-fold error already exists at the filter. Inspect histogram coverage, freshness and correlations before changing a plan.",
    "explanation": "The 1200-fold error already exists at the filter. Inspect histogram coverage, freshness and correlations before changing a plan."
  },
  {
    "id": "join-strategies",
    "title": "Explain a physical join choice",
    "level": "Advanced",
    "module": "Performance and debugging",
    "minutes": 8,
    "outcome": "Relate join algorithms to input size and indexed access.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "Eight selected jobs probe an indexed booking key. Another report matches two large, unsorted inputs on equality.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which pair of strategies is plausible?",
    "choices": [
      "A merge join always, even if sorting dominates the cost.",
      "A hash join always because an index cannot support a join.",
      "Indexed nested loops for the small outer input and a hash join for the large equality match."
    ],
    "correct": 2,
    "retryHint": "Loops can make a few cheap probes. Hashing can process large unsorted inputs. Merge becomes attractive when both inputs already have compatible order.",
    "explanation": "Loops can make a few cheap probes. Hashing can process large unsorted inputs. Merge becomes attractive when both inputs already have compatible order."
  },
  {
    "id": "parameter-plans",
    "title": "Separate conversions from parameter sensitivity",
    "level": "Advanced",
    "module": "Performance and debugging",
    "minutes": 8,
    "outcome": "Distinguish type conversion costs from parameter-sensitive plans.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "Plan A converts an indexed text asset code to int during comparison. Plan B compares matching types but reads 2 rows for one site and 500000 for another.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "What should be investigated in each case?",
    "choices": [
      "Align parameter and column types in A, then compare plans and measurements across site sizes in B.",
      "Update statistics alone to remove the conversion in A.",
      "Force one seek plan for every site in B."
    ],
    "correct": 0,
    "retryHint": "A column-side conversion may impair a seek. Skew makes the best access path depend on the value even after types match.",
    "explanation": "A column-side conversion may impair a seek. Skew makes the best access path depend on the value even after types match."
  },
  {
    "id": "measure-rewrite",
    "title": "Measure a report rewrite",
    "level": "Advanced",
    "module": "Performance and debugging",
    "minutes": 8,
    "outcome": "Reconcile duplicate counts before comparing execution costs.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "For identical parameters, baseline median reads are 9200 and candidate reads are 800. The candidate drops a second labor booking worth the same amount as the first.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Can the candidate replace the baseline?",
    "choices": [
      "Accept it because logical reads fell.",
      "Repair duplicate handling, reconcile results, then repeat controlled measurements.",
      "Compare elapsed times from two different date ranges."
    ],
    "correct": 1,
    "retryHint": "Preserve row multiplicity and units first. Compare representative parameter sets, cache conditions, reads, CPU and elapsed time across repeated runs.",
    "explanation": "Preserve row multiplicity and units first. Compare representative parameter sets, cache conditions, reads, CPU and elapsed time across repeated runs."
  },
  {
    "id": "permission-audit",
    "title": "Attribute an approved status change",
    "level": "Advanced",
    "module": "Production SQL",
    "minutes": 8,
    "outcome": "Choose least-privilege execution and an attributable audit trail.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "A planner needs one approved status transition. Auditors need to establish who changed which order, when, and from what prior value.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which design fits?",
    "choices": [
      "Grant database owner and retain only the latest status.",
      "Share one login and log only the number of changes.",
      "Grant execution on the controlled procedure and capture actor, order, time, old and new status in protected audit records."
    ],
    "correct": 2,
    "retryHint": "Restrict the operation and retain evidence tied to the authenticated actor. Limit who can change the audit records.",
    "explanation": "Restrict the operation and retain evidence tied to the authenticated actor. Limit who can change the audit records."
  },
  {
    "id": "stage-import",
    "title": "Reconcile an incoming receipt file",
    "level": "Advanced",
    "module": "Production SQL",
    "minutes": 8,
    "outcome": "Balance accepted, duplicate and rejected receipt counts.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "Three source lines arrive: R1 with 4 pieces, duplicate R1 with 4 pieces, and R2 with quantity abc. Each source line needs a disposition.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which reconciliation is correct?",
    "choices": [
      "One accepted, one duplicate, one rejected with the original input retained.",
      "Two accepted and one missing.",
      "Aggregate by receipt first and record only accepted quantities."
    ],
    "correct": 0,
    "retryHint": "Preserve source line identity in staging. Validate type and business key before posting and account for every input line.",
    "explanation": "Preserve source line identity in staging. Validate type and business key before posting and account for every input line."
  },
  {
    "id": "incremental-load",
    "title": "Recover a late receipt on replay",
    "level": "Advanced",
    "module": "Production SQL",
    "minutes": 8,
    "outcome": "Select a replay-safe key and checkpoint for late arrivals.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "A receipt effective Monday reaches the source on Thursday. Wednesday’s load already completed. Processing may restart after target commit.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "How can the pipeline handle both conditions?",
    "choices": [
      "Read only business dates later than Wednesday.",
      "Read by a reliable change cursor and apply by stable receipt key before advancing the checkpoint.",
      "Append every replay and deduplicate totals in reports."
    ],
    "correct": 1,
    "retryHint": "A source change cursor can capture late business dates. An idempotent target write makes replay safe. ETL transforms before loading the target, while ELT transforms after landing the input.",
    "explanation": "A source change cursor can capture late business dates. An idempotent target write makes replay safe. ETL transforms before loading the target, while ELT transforms after landing the input."
  },
  {
    "id": "temporal-report",
    "title": "Distinguish effective and recorded time",
    "level": "Advanced",
    "module": "Production SQL",
    "minutes": 8,
    "outcome": "Distinguish a business-effective date from the date a change became known.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "On April 8 a planner records a correction effective April 1. A report asks what staff knew on April 5 about the April 3 assignment.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which time filters matter?",
    "choices": [
      "Apply April 3 only to the latest row.",
      "Use the April 8 entry because its effective date is earlier.",
      "Use April 5 for recorded knowledge and April 3 for business effectiveness."
    ],
    "correct": 2,
    "retryHint": "Effective time identifies when a fact applies. Recorded history identifies when the system knew it. Both dimensions are needed for this question.",
    "explanation": "Effective time identifies when a fact applies. Recorded history identifies when the system knew it. Both dimensions are needed for this question."
  },
  {
    "id": "schema-rollout",
    "title": "Stage a required-field migration",
    "level": "Advanced",
    "module": "Production SQL",
    "minutes": 8,
    "outcome": "Sequence a compatible backfill, writer change and constraint rollout.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "Old clients omit the new priority field. Existing jobs have missing priorities and the application cannot stop during rollout.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which rollout protects existing clients and records?",
    "choices": [
      "Introduce a compatible field, backfill, validate, switch writers, then enforce the final rule.",
      "Enforce NOT NULL immediately and backfill tomorrow.",
      "Delete all jobs that old clients created."
    ],
    "correct": 0,
    "retryHint": "Verify each transition against mixed client versions. Retire old behavior only after writers and existing rows satisfy the final contract.",
    "explanation": "Verify each transition against mixed client versions. Retire old behavior only after writers and existing rows satisfy the final contract."
  },
  {
    "id": "restore-control",
    "title": "Prove a recovery point",
    "level": "Advanced",
    "module": "Production SQL",
    "minutes": 8,
    "outcome": "Validate a point-in-time restore against independent controls.",
    "walkthrough": true,
    "walkthroughLabel": "SQL Server · illustrative maintenance scenario · diagnostic walkthrough",
    "context": "A full backup at midnight and an intact log chain cover an accidental deletion at 14:03. The recovery target is immediately before deletion.",
    "inputs": [],
    "sql": "",
    "lines": [],
    "question": "Which rehearsal demonstrates recovery?",
    "choices": [
      "Report that backup files exist.",
      "Restore to an isolated destination through the target time and reconcile job keys and ledger totals to controls.",
      "Restore only midnight and assume all later activity is present."
    ],
    "correct": 1,
    "retryHint": "Validate the log chain and supported recovery model, test consistency and application reads, and measure elapsed recovery time against the objective.",
    "explanation": "Validate the log chain and supported recovery model, test consistency and application reads, and measure elapsed recovery time against the objective."
  },
  {
    "id": "json-grain",
    "title": "Expand a JSON parts array",
    "level": "Specialist",
    "module": "Optional specialist reference",
    "minutes": 4,
    "outcome": "Identify the key and position of each expanded array element.",
    "context": "One receipt contains two entries for the same part with quantities 2 and 3.",
    "reference": true,
    "sql": "",
    "explanation": "Expanding the array produces two receipt-line rows. Preserve the receipt key and array index before totaling five pieces. SQL Server OPENJSON can expose each array element and its key."
  },
  {
    "id": "xml-namespace",
    "title": "Read a namespaced XML receipt",
    "level": "Specialist",
    "module": "Optional specialist reference",
    "minutes": 4,
    "outcome": "Match XML elements using their namespace URI.",
    "context": "<Receipt xmlns=\"urn:eam\"><Qty>3</Qty></Receipt>",
    "reference": true,
    "sql": "",
    "explanation": "Bind a query prefix to urn:eam and use that prefix on Receipt and Qty in the XML path. Matching local spelling alone misses elements in this namespace."
  },
  {
    "id": "spatial-units",
    "title": "Compare distances between assets",
    "level": "Specialist",
    "module": "Optional specialist reference",
    "minutes": 4,
    "outcome": "Check the coordinate system and distance units before comparing assets.",
    "context": "A crew wants assets within 500 metres. Coordinates are latitude and longitude.",
    "reference": true,
    "sql": "",
    "explanation": "Use a suitable geographic reference system and verify the distance unit associated with its SRID. A planar distance between degree coordinates cannot be interpreted directly as metres."
  },
  {
    "id": "fulltext-tokens",
    "title": "Choose token or substring search",
    "level": "Specialist",
    "module": "Optional specialist reference",
    "minutes": 4,
    "outcome": "Choose full-text matching or a literal substring predicate.",
    "context": "A technician searches descriptions for a word form. Another searches for the middle of a serial code.",
    "reference": true,
    "sql": "",
    "explanation": "Use a configured full-text index and language rules for word or inflection searches. For a literal substring, choose a substring predicate and measure its access cost. Punctuation can split a serial code into tokens."
  },
  {
    "id": "columnstore-partitions",
    "title": "Separate partition pruning from columnstore",
    "level": "Specialist",
    "module": "Optional specialist reference",
    "minutes": 4,
    "outcome": "Distinguish partition elimination from column-oriented storage.",
    "context": "Five years of readings are partitioned by month. A report sums one measure over the last month.",
    "reference": true,
    "sql": "",
    "explanation": "A compatible date predicate can eliminate partitions. Columnstore can reduce the columns read and compress analytical data. Inspect both effects separately in the plan."
  },
  {
    "id": "warehouse-grain",
    "title": "Design a maintenance fact table",
    "level": "Specialist",
    "module": "Optional specialist reference",
    "minutes": 4,
    "outcome": "Define an additive booking fact at a single grain.",
    "context": "Two labor bookings belong to one activity. Its asset changes department after the bookings.",
    "reference": true,
    "sql": "",
    "explanation": "Store one fact per booking with hours and cost at that grain. Join to the dimension version effective at the booking time to preserve historical department attribution. Joining every historical version multiplies facts."
  }
];

// Inspect the declared schema and exercise it after capturing the learner's rows.
const schemaProbes = {
  'define-table': {
    mutate: "INSERT INTO balance(part,qty,price) VALUES ('PROBE',3,7); UPDATE balance SET qty=4 WHERE part='PROBE';",
    query: `SELECT value FROM balance WHERE part='PROBE' AND EXISTS
      (SELECT 1 FROM pragma_table_xinfo('balance') WHERE name='value' AND hidden=3)
      AND (SELECT count(*) FROM pragma_table_xinfo('balance') WHERE name IN ('part','qty','price') AND "notnull"=1)=3
      AND EXISTS (SELECT 1 FROM pragma_table_info('balance') WHERE name='part' AND pk=1)`,
    rows: [[28]], message:'Define the required key, required inputs and stored generated value. Changing qty must recalculate value.'
  },
  'live-view': {
    mutate: "UPDATE job SET status='Closed'; INSERT INTO job VALUES(199,'Open');",
    query: "SELECT id FROM open_jobs WHERE EXISTS (SELECT 1 FROM sqlite_schema WHERE name='open_jobs' AND type='view') ORDER BY id",
    rows: [[199]], message:'Create a view that follows later changes to job status.'
  },
  'temporary-review': {
    query: "SELECT type FROM sqlite_temp_schema WHERE name='review' AND (SELECT status FROM job WHERE id=102)='Open' AND (SELECT status FROM job WHERE id=101)='Open'",
    rows: [['table']], message:'Create a temporary table for the original closed jobs and reopen job 102.'
  },
  'add-column': {
    mutate: "INSERT INTO job(id) VALUES(199);",
    query: `SELECT priority FROM job WHERE id=199 AND EXISTS (SELECT 1 FROM pragma_table_info('job') WHERE name='priority' AND "notnull"=1 AND dflt_value IS NOT NULL)`,
    rows: [['Normal']], message:'The new required column must supply Normal when a later insert omits it.'
  }
};
const projectChecks = {
  'project-asset-family': {
    lessons: ['recursive-equipment','hierarchy-paths'],
    change: "INSERT INTO edge VALUES ('A','S','T'),('A','T','U'),('B','U','Z');",
    rows: [['M'],['P'],['S'],['T'],['U']],
    criterion: 'Follow deeper descendants in A without duplicates or crossing organizations.'
  },
  'project-backlog': {
    lessons: ['null-filters','status-share'],
    change: "INSERT INTO job VALUES(6,'Repair','Held','2026-05-08'),(7,'Repair','Open',NULL),(8,'PM','Open','2026-05-11');",
    rows: [['PM',3,1,1],['Repair',3,1,1]],
    criterion: 'Recount held, undated and future jobs using the same cutoff.'
  },
  'project-repair-cost': {
    lessons: ['outer-predicate','reconcile-labor'],
    change: "INSERT INTO issue VALUES(101,1,2,100),(102,1,9,500); INSERT INTO task VALUES(101,3);",
    rows: [[1,4,12000,1200,13200],[2,1,4000,0,4000],[3,0,0,0,0]],
    criterion: 'Include new charges and empty activities without multiplying labor or mixing jobs.'
  },
  'project-availability': {
    lessons: ['merged-downtime','reliability-exposure'],
    change: "INSERT INTO outage VALUES(10,14); INSERT INTO failure VALUES(5,1,6);",
    rows: [[6,1.5,3]],
    criterion: 'Clip overlapping outages and recompute both averages after another completed repair.'
  },
  'project-purchase-receipts': {
    lessons: ['row-grain','outer-reconcile'],
    change: "INSERT INTO receipt VALUES('R4',1,1),('R4',1,1),('R5',2,1);",
    rows: [[1,20,16,4],[2,5,4,1]],
    criterion: 'Count distinct events even when quantities match and update each line independently.'
  }
};

function gradeMatches(result, columns, rows) {
  return !result.truncated &&
    JSON.stringify(result.columns.map(c=>c.toLowerCase())) === JSON.stringify(columns.map(c=>c.toLowerCase())) &&
    JSON.stringify(result.rows) === JSON.stringify(rows);
}

function preparation(g) {
  const check = projectChecks[g.id];
  const previous = tutorialGuides[tutorialGuides.indexOf(g)-1];
  const ids = check ? check.lessons : previous && !g.reference ? [previous.id] : [];
  const links = ids.map(id=>A('sql-tutorial/'+guideRoute(id), tutorialGuides.find(l=>l.id===id).title));
  const source = g.reference || g.walkthrough
    ? '<p><a href="https://learn.microsoft.com/en-us/sql/t-sql/language-reference">Microsoft Transact-SQL reference</a></p>'
    : '<p><a href="https://www.sqlite.org/lang_select.html">SQLite SELECT reference</a></p>';
  const intro = links.length ? '<p>Recommended preparation · '+links.join(' · ')+'</p>' : '';
  if (!check) return source + intro;
  return source + intro + '<h2>Project rubric · 3 points required</h2><ol><li>Match the requested headings, values and row order.</li><li>Pass a second dataset. '+E(check.criterion)+'</li><li>Answer the interpretation question correctly.</li></ol>' +
    (guideState(g.id).needsRecheck ? '<p>Run Check my answer again for certificate credit under the new rubric.</p>' : '');
}

function guideState(id) {
  const state = read('tutorialGuides', {})[id] || {};
  if (projectChecks[id] && state.passed && state.rubricVersion !== 2) {
    return {...state, passed:false, needsRecheck:true};
  }
  return state;
}
function saveGuide(id, changes) {
  write('tutorialGuides', {...read('tutorialGuides', {}), [id]: {...read('tutorialGuides', {})[id], ...changes}});
}
const tutorialProjects = [
  {
    "id": "project-asset-family",
    "title": "Find the pump and its asset family",
    "module": "EAM project practice",
    "level": "Project",
    "minutes": 25,
    "outcome": "Report distinct PLANT A assets reachable from P, including P itself. Return one code per asset, sorted by code. Repeated paths and cycles must terminate.",
    "context": "Use the disposable fixture to build and reconcile your report. Monetary amounts are in cents.",
    "inputs": [],
    "prediction": "Before running the control query, predict its output from the fixture.",
    "sql": "SELECT parent,child FROM edge WHERE org='A' ORDER BY parent,child",
    "expected": [
      [
        "parent",
        "child"
      ],
      [
        [
          "M",
          "S"
        ],
        [
          "P",
          "M"
        ],
        [
          "P",
          "S"
        ],
        [
          "S",
          "P"
        ]
      ]
    ],
    "lines": [
      "Use this result as an independent control for the final report."
    ],
    "mistake": "Every asset has exactly one parent.",
    "practice": "Report distinct PLANT A assets reachable from P, including P itself. Return one code per asset, sorted by code. Repeated paths and cycles must terminate.",
    "hint": "A repeated node has already contributed its reachable children.",
    "solution": "WITH RECURSIVE family(code) AS (VALUES('P') UNION SELECT e.child FROM edge e JOIN family f ON e.parent=f.code WHERE e.org='A') SELECT code FROM family ORDER BY code",
    "answer": [
      [
        "code"
      ],
      [
        [
          "M"
        ],
        [
          "P"
        ],
        [
          "S"
        ]
      ]
    ],
    "question": "Why deduplicate node identities during recursion?",
    "choices": [
      "A repeated node has already contributed its reachable children.",
      "Every asset has exactly one parent."
    ],
    "correct": 0,
    "sandbox": {
      "setup": "CREATE TABLE edge(org,parent,child); INSERT INTO edge VALUES ('A','P','M'),('A','P','S'),('A','M','S'),('A','S','P'),('B','P','X');",
      "readResult": true
    }
  },
  {
    "id": "project-backlog",
    "title": "Explain the maintenance backlog",
    "module": "EAM project practice",
    "level": "Project",
    "minutes": 25,
    "outcome": "At the start of 2026-05-10 UTC, report one row per work type with open_count, overdue and undated. Only Open and Held are active. A due date before the reporting date is overdue. Count an undated job in the backlog. Sort by kind.",
    "context": "Use the disposable fixture to build and reconcile your report. Monetary amounts are in cents.",
    "inputs": [],
    "prediction": "Before running the control query, predict its output from the fixture.",
    "sql": "SELECT status,COUNT(*) AS jobs FROM job GROUP BY status ORDER BY status",
    "expected": [
      [
        "status",
        "jobs"
      ],
      [
        [
          "Canceled",
          1
        ],
        [
          "Closed",
          1
        ],
        [
          "Held",
          1
        ],
        [
          "Open",
          2
        ]
      ]
    ],
    "lines": [
      "Use this result as an independent control for the final report."
    ],
    "mistake": "It is automatically overdue.",
    "practice": "At the start of 2026-05-10 UTC, report one row per work type with open_count, overdue and undated. Only Open and Held are active. A due date before the reporting date is overdue. Count an undated job in the backlog. Sort by kind.",
    "hint": "It counts as active and undated.",
    "solution": "SELECT kind,COUNT(*) AS open_count,SUM(CASE WHEN due<'2026-05-10' THEN 1 ELSE 0 END) AS overdue,SUM(due IS NULL) AS undated FROM job WHERE status IN ('Open','Held') GROUP BY kind ORDER BY kind",
    "answer": [
      [
        "kind",
        "open_count",
        "overdue",
        "undated"
      ],
      [
        [
          "PM",
          2,
          1,
          1
        ],
        [
          "Repair",
          1,
          0,
          0
        ]
      ]
    ],
    "question": "What happens to a held job without a due date?",
    "choices": [
      "It is automatically overdue.",
      "It counts as active and undated."
    ],
    "correct": 1,
    "sandbox": {
      "setup": "CREATE TABLE job(id,kind,status,due); INSERT INTO job VALUES(1,'PM','Open','2026-05-09'),(2,'PM','Held',NULL),(3,'Repair','Open','2026-05-10'),(4,'Repair','Canceled','2026-05-01'),(5,'PM','Closed','2026-05-03');",
      "readResult": true
    }
  },
  {
    "id": "project-repair-cost",
    "title": "Reconcile the cost of one repair",
    "module": "EAM project practice",
    "level": "Project",
    "minutes": 25,
    "outcome": "Return one row per activity for job 101 with activity, hours, labor_cents, material_cents and total_cents. Include both equal bookings. Negative issue quantities are returns. Sort by activity.",
    "context": "Use the disposable fixture to build and reconcile your report. Monetary amounts are in cents.",
    "inputs": [],
    "prediction": "Before running the control query, predict its output from the fixture.",
    "sql": "SELECT SUM(hours) AS booked_hours FROM booking WHERE job=101",
    "expected": [
      [
        "booked_hours"
      ],
      [
        [
          5
        ]
      ]
    ],
    "lines": [
      "Use this result as an independent control for the final report."
    ],
    "mistake": "Three distinct hour values and gross material issues.",
    "practice": "Return one row per activity for job 101 with activity, hours, labor_cents, material_cents and total_cents. Include both equal bookings. Negative issue quantities are returns. Sort by activity.",
    "hint": "Five booked hours and 17000 cents of net cost.",
    "solution": "WITH l AS (SELECT activity,SUM(hours) hours,SUM(hours*rate) labor_cents FROM booking WHERE job=101 GROUP BY activity), m AS (SELECT activity,SUM(qty*price) material_cents FROM issue WHERE job=101 GROUP BY activity) SELECT t.activity,coalesce(hours,0) hours,coalesce(labor_cents,0) labor_cents,coalesce(material_cents,0) material_cents,coalesce(labor_cents,0)+coalesce(material_cents,0) total_cents FROM task t LEFT JOIN l USING(activity) LEFT JOIN m USING(activity) WHERE t.job=101 ORDER BY t.activity",
    "answer": [
      [
        "activity",
        "hours",
        "labor_cents",
        "material_cents",
        "total_cents"
      ],
      [
        [
          1,
          4,
          12000,
          1000,
          13000
        ],
        [
          2,
          1,
          4000,
          0,
          4000
        ]
      ]
    ],
    "question": "Which independent controls should agree with the report?",
    "choices": [
      "Five booked hours and 17000 cents of net cost.",
      "Three distinct hour values and gross material issues."
    ],
    "correct": 0,
    "sandbox": {
      "setup": "CREATE TABLE task(job,activity); INSERT INTO task VALUES(101,1),(101,2); CREATE TABLE booking(job,activity,hours,rate); INSERT INTO booking VALUES(101,1,2,3000),(101,1,2,3000),(101,2,1,4000),(102,1,6,1500); CREATE TABLE issue(job,activity,qty,price); INSERT INTO issue VALUES(101,1,3,500),(101,1,-1,500);",
      "readResult": true
    }
  },
  {
    "id": "project-availability",
    "title": "Measure reliability over one shift",
    "module": "EAM project practice",
    "level": "Project",
    "minutes": 25,
    "outcome": "For pump P over [0,12) hours, report down_hours, mtbf_hours and mttr_hours. Count unavailable hour slots once. Divide operating exposure by qualifying failures and completed repair duration by completed repairs.",
    "context": "Use the disposable fixture to build and reconcile your report. Monetary amounts are in cents.",
    "inputs": [],
    "prediction": "Before running the control query, predict its output from the fixture.",
    "sql": "SELECT COUNT(*) AS failures FROM failure WHERE qualifies=1",
    "expected": [
      [
        "failures"
      ],
      [
        [
          3
        ]
      ]
    ],
    "lines": [
      "Use this result as an independent control for the final report."
    ],
    "mistake": "Every incident overlapping the window.",
    "practice": "For pump P over [0,12) hours, report down_hours, mtbf_hours and mttr_hours. Count unavailable hour slots once. Divide operating exposure by qualifying failures and completed repair duration by completed repairs.",
    "hint": "Completed qualifying repairs.",
    "solution": "WITH RECURSIVE slots(h) AS (VALUES(0) UNION ALL SELECT h+1 FROM slots WHERE h<11), d AS (SELECT count(*) n FROM slots WHERE EXISTS(SELECT 1 FROM outage WHERE h>=start_h AND h<end_h)) SELECT n AS down_hours,(12-n)*1.0/NULLIF(count(*),0) AS mtbf_hours,avg(repair_h) AS mttr_hours FROM d CROSS JOIN failure WHERE qualifies=1",
    "answer": [
      [
        "down_hours",
        "mtbf_hours",
        "mttr_hours"
      ],
      [
        [
          5,
          2.3333333333333335,
          1.5
        ]
      ]
    ],
    "question": "Which repairs belong in the MTTR denominator?",
    "choices": [
      "Every incident overlapping the window.",
      "Completed qualifying repairs."
    ],
    "correct": 1,
    "sandbox": {
      "setup": "CREATE TABLE outage(start_h,end_h); INSERT INTO outage VALUES(-1,2),(1,3),(9,11); CREATE TABLE failure(id,qualifies,repair_h); INSERT INTO failure VALUES(1,1,2),(2,1,1),(3,1,NULL),(4,0,3);",
      "readResult": true
    }
  },
  {
    "id": "project-purchase-receipts",
    "title": "Trace a spare from purchase to receipt",
    "module": "EAM project practice",
    "level": "Project",
    "minutes": 25,
    "outcome": "Report line, ordered_each, received_each and outstanding_each, sorted by line. A box contains four pieces. Count a repeated receipt key once. Reversals have negative quantities. Include lines without receipts.",
    "context": "Use the disposable fixture to build and reconcile your report. Monetary amounts are in cents.",
    "inputs": [],
    "prediction": "Before running the control query, predict its output from the fixture.",
    "sql": "SELECT SUM(ordered_each) AS ordered_each FROM po",
    "expected": [
      [
        "ordered_each"
      ],
      [
        [
          25
        ]
      ]
    ],
    "lines": [
      "Use this result as an independent control for the final report."
    ],
    "mistake": "Its quantity, even across different receipts.",
    "practice": "Report line, ordered_each, received_each and outstanding_each, sorted by line. A box contains four pieces. Count a repeated receipt key once. Reversals have negative quantities. Include lines without receipts.",
    "hint": "Its stable event key, including a separate key for a reversal.",
    "solution": "WITH events AS (SELECT DISTINCT event,line,boxes FROM receipt), net AS (SELECT line,SUM(boxes*4) AS qty FROM events GROUP BY line) SELECT po.line,ordered_each,coalesce(qty,0) received_each,ordered_each-coalesce(qty,0) outstanding_each FROM po LEFT JOIN net USING(line) ORDER BY po.line",
    "answer": [
      [
        "line",
        "ordered_each",
        "received_each",
        "outstanding_each"
      ],
      [
        [
          1,
          20,
          12,
          8
        ],
        [
          2,
          5,
          0,
          5
        ]
      ]
    ],
    "question": "After a restart, what identifies the same receipt movement?",
    "choices": [
      "Its stable event key, including a separate key for a reversal.",
      "Its quantity, even across different receipts."
    ],
    "correct": 0,
    "sandbox": {
      "setup": "CREATE TABLE po(line,ordered_each); INSERT INTO po VALUES(1,20),(2,5); CREATE TABLE receipt(event,line,boxes); INSERT INTO receipt VALUES('R1',1,3),('R1',1,3),('R2',1,-1),('R3',1,1);",
      "readResult": true
    }
  }
];

// Historical chapter completion provides reading evidence only.
const legacyReading = {
  intro:'maintenance-log','execution-order':'logical-query-order','select-distinct':'result-headings',
  'where-operators':'filter-range','logical-in-between':'boolean-groups','like-patterns':'like-patterns',
  'null-handling':'null-filters','order-limit':'result-pages',aggregates:'group-threshold',
  'group-by':'group-threshold',having:'group-threshold','conditional-agg':'status-share',
  'inner-join':'matched-tasks','left-join':'outer-predicate','self-join':'self-join-peers',
  'composite-joins':'reconcile-labor','anti-joins':'anti-null','cross-join':'cross-roster',
  subqueries:'scalar-baseline','set-ops':'set-lists',cte:'named-subtotals','recursive-cte':'recursive-equipment',
  'case-when':'case-bands','string-funcs':'tag-text','math-cast':'convert-values','date-time':'calendar-month',
  'window-basics':'window-share','window-ranking':'rank-jobs','window-offset':'meter-periods',
  'ddl-constraints':'constraint-checks','views-indexes':'live-view',performance:'plan-rows'
};
function readingHistory() {
  return new Set(read('sqlTutorialDone',[]).map(id=>legacyReading[id]).filter(Boolean));
}
function moduleProgress() {
  const modules = new Map();
  for (const g of tutorialGuides.filter(g=>!g.reference)) {
    const name = g.module || g.level;
    if (!modules.has(name)) modules.set(name,[]);
    modules.get(name).push(g);
  }
  return '<details><summary>Progress by module</summary>'+Array.from(modules,([name,group])=>
    '<p>'+E(name)+' · '+group.filter(g=>guideState(g.id).passed).length+' / '+group.length+' skill checks</p>').join('')+'</details>';
}
function guideRoute(id) { return id === 'like-patterns' ? 'guided-like-patterns' : id; }
function guideIndex() {
  const historical = readingHistory();
  const completed = tutorialGuides.filter(g => !g.reference && guideState(g.id).passed === true).length;
  const resume = [...tutorialGuides,...tutorialProjects].find(g=>g.id===read('sqlTutorialResume',''));
  const projects = '<section class="section tut-section" id="eam-project-practice"><h2>EAM project practice</h2><div class="grid">'+
    tutorialProjects.map(g=>'<a class="tile tut-card" data-tut-search="'+E((g.title+' '+g.practice).toLowerCase())+'" href="#sql-tutorial/'+g.id+'"><h3>'+E(g.title)+'</h3><p>'+E(g.outcome)+'</p><small>'+(guideState(g.id).passed?'Skill check passed':'Open project')+'</small></a>').join('')+'</div></section>';
  return moduleProgress()+(resume ? '<p>'+A('sql-tutorial/'+guideRoute(resume.id),'Resume · '+resume.title,'button')+'</p>' : '')+projects+'<section class="section tut-section" id="guided-lessons"><h2>Guided lessons</h2><p>' + completed + ' of ' + tutorialGuides.filter(g=>!g.reference).length + ' skill checks passed</p><div class="grid">' +
    tutorialGuides.map(g => '<a class="tile tut-card" data-tut-search="'+E((g.title+' '+g.outcome+' '+g.sql+' '+g.level+' '+(g.module || '')).toLowerCase())+'" href="#sql-tutorial/'+guideRoute(g.id)+'"><small>'+(g.module || g.level)+' · '+g.minutes+' min'+(guideState(g.id).passed?' · Skill check passed':historical.has(g.id)?' · Related chapter completed':guideState(g.id).opened?' · Opened':'')+'</small><h3>'+E(g.title)+'</h3><p>'+E(g.outcome)+'</p></a>').join('')+'</div></section>';
}
function practiceEditor(g, extra = false) {
  const state = guideState(g.id);
  const fixture = g.sandbox;
  const starter = extra ? "SELECT EVT_CODE, EVT_STATUS FROM R5EVENTS ORDER BY EVT_CODE LIMIT 5" : "";
  const draft = state.draft ?? starter;
  return '<section class="panel lesson-practice"><h2>Try it independently</h2><p>'+
    E(extra ? 'Explore work-order rows in the SQLite practice dataset.' : g.practice)+'</p>'+
    '<div class="editor-shell"><div class="editor-head"><label for="guideAnswer">Your SQL</label><span>'+
    (fixture ? 'SQLite · disposable lesson fixture' : 'SQLite · Synthetic Workspace')+'</span></div>'+
    '<textarea rows="6" id="guideAnswer" spellcheck="false">'+E(draft)+'</textarea></div>'+
    '<button type="button" class="primary" id="practiceRun">Run your SQL</button>'+
    '<div id="practiceResult" role="status" aria-live="polite"></div></section>';
}
async function runSqlAction(button, current, focusTarget, task) {
  const focused = document.activeElement === button;
  button.disabled = true;
  try { await task(); }
  finally {
    button.disabled = false;
    const target = typeof focusTarget === 'function' ? focusTarget() : focusTarget;
    if (focused && current === generation && target &&
        (document.activeElement === document.body || document.activeElement === button)) {
      target.tabIndex = -1;
      target.focus();
    }
  }
}
function wirePractice(g, current) {
  const editor = $('guideAnswer'), button = $('practiceRun'), output = $('practiceResult');
  editor.oninput = () => saveGuide(g.id,{draft:editor.value});
  button.onclick = () => {
    if (!editor.value.trim()) { output.textContent='Enter a query first.'; editor.focus(); return; }
    return runSqlAction(button, current, () => output.firstElementChild, async () => {
      output.textContent='Running…';
      try {
        const fixture = g.sandbox;
        const result = await runTrainingQuery(editor.value, fixture ? 'tutorial-sandbox' : 'training', fixture);
        if (current !== generation) return;
        output.innerHTML='<p>'+result.rows.length+' row'+(result.rows.length===1?'':'s')+
          (result.truncated?' shown · result truncated':' returned')+'</p>'+table(result.columns,result.rows);
      } catch(error) { output.innerHTML='<p>'+E(error.message)+'</p>'; }
    });
  };
}
function guidePage(g) {
  const s = guideState(g.id);
  const path = g.level === 'Project' ? tutorialProjects : tutorialGuides.filter(lesson => g.reference ? lesson.reference : !lesson.reference);
  const position = path.indexOf(g);
  const links = [[path[position - 1], 'Previous'], [path[position + 1], 'Next']]
    .filter(([lesson]) => lesson)
    .map(([lesson, label]) => A('sql-tutorial/' + guideRoute(lesson.id), label + ' · ' + lesson.title));
  if (g.reference) {
    return H('SQL Tutorial · Optional specialist reference', g.title, g.outcome) + preparation(g) +
      '<p>SQL Server · illustrative maintenance scenario</p><p>'+E(g.context)+'</p><p>'+E(g.explanation)+'</p><p>'+A('sql-tutorial','All lessons')+'</p>' +
      practiceEditor(g,true)+'<nav aria-label="Specialist references">'+links.join(' · ')+'</nav>';
  }
  if (g.walkthrough) {
    return H('SQL Tutorial · '+g.module, g.title, g.outcome) + preparation(g) +
      '<p>'+A('sql-tutorial','All lessons')+' · '+E(g.walkthroughLabel || 'SQL Server · illustrative inventory data · two-session walkthrough')+'</p><p>'+E(g.context)+'</p>' +
      g.inputs.map(([title,columns,rows])=>'<h2>'+E(title)+'</h2>'+table(columns,rows)).join('') +
      (g.sql ? '<pre>'+E(g.sql)+'</pre><ul>'+g.lines.map(line=>'<li>'+E(line)+'</li>').join('')+'</ul>' : '') +
      '<fieldset><legend>'+E(g.question)+'</legend>'+g.choices.map((choice,i)=>'<label><input type="radio" name="guideCheck" value="'+i+'" '+(s.choice===i?'checked':'')+'> '+E(choice)+'</label>').join('')+'</fieldset>' +
      '<button id="gradeGuide">Check my answer</button><p id="guideFeedback" role="status">'+(s.passed?'Skill check passed.':'')+'</p>'+practiceEditor(g,true)+'<nav aria-label="Guided lessons">'+links.join(' · ')+'</nav>';
  }
  return H('SQL Tutorial · '+(g.module || g.level), g.title, g.outcome) + preparation(g) + '<p>'+A('sql-tutorial','All lessons')+' · '+g.minutes+' min · '+(g.sandbox ? 'Disposable SQLite sandbox' : 'Synthetic Workspace · SQLite')+'</p><p>'+E(g.context)+'</p>' +
    (g.sandbox ? '<details><summary>Sandbox setup and result check</summary><pre>'+E(g.sandbox.setup || '-- Empty database')+'</pre><pre>'+E(g.sandbox.inspect || 'Read the submitted query result.')+'</pre></details>' : '') +
    g.inputs.map(([name,columns,rows])=>'<h2>'+E(name)+'</h2>'+table(columns,rows)).join('') +
    '<label for="guidePredict">'+E(g.prediction)+'</label><textarea id="guidePredict">'+E(s.prediction || '')+'</textarea>' +
    '<details><summary>Trace the rows and explain the query</summary>'+(g.pairs ? table(...g.pairs) : '')+'<pre>'+E(g.sql)+'</pre><ol>'+g.lines.map(l=>'<li>'+E(l)+'</li>').join('')+'</ol>'+table(...g.expected)+'<p>'+E(g.mistake)+'</p></details>'+
    (g.sandbox ? '<p><button id="runSandboxExample">Run example in disposable sandbox</button></p><div id="sandboxResult" role="status"></div>' : '<p>'+A('sql/tutorial-'+g.id,'Run example in SQL Workspace','button')+'</p>')+practiceEditor(g)+'<section class="panel"><details><summary>Hint</summary>'+E(g.hint)+'</details><details><summary>Worked solution</summary><pre>'+E(g.solution)+'</pre></details><fieldset><legend>'+E(g.question)+'</legend>'+g.choices.map((choice,i)=>'<label><input type="radio" name="guideCheck" value="'+i+'" '+(s.choice===i?'checked':'')+'> '+E(choice)+'</label>').join('')+'</fieldset><button id="gradeGuide">Check my answer</button><p id="guideFeedback" role="status">'+(s.passed?'Skill check passed.':'')+'</p></section>' + (links.length ? '<nav aria-label="Guided lessons">'+links.join(' · ')+'</nav>' : '');
}
function wireGuide(g, current) {
  saveGuide(g.id,{opened:true});
  write('sqlTutorialResume',g.id);
  wirePractice(g,current);
  if (g.reference) return;
  const launch = document.querySelector('a[href="#sql/tutorial-' + g.id + '"]');
  const prior = guideState(g.id).returnY;
  if (typeof prior === 'number') requestAnimationFrame(() => {
    if (current === generation) { window.scrollTo({top:prior, behavior:'instant'}); saveGuide(g.id,{returnY:null}); }
  });
  if (g.walkthrough) {
    document.querySelectorAll('input[name="guideCheck"]').forEach(input => input.onchange = () => saveGuide(g.id,{choice:Number(input.value)}));
    $('gradeGuide').onclick = () => {
      const passed = guideState(g.id).choice === g.correct;
      if (passed) {
        saveGuide(g.id,{passed:true});
        window.EAMCertificates?.checkAndIssueCertificates({notify:true,origin:$('gradeGuide')});
      }
      $('guideFeedback').textContent = passed ? 'Skill check passed. '+(g.explanation || '') : (g.retryHint || 'Trace what each session holds or can see, then try again.');
    };
    return;
  }
  if (g.sandbox) {
    $('runSandboxExample').onclick = async () => {
      const output = $('sandboxResult');
      try {
        const result = await runTrainingQuery(g.sql, 'tutorial-sandbox', g.sandbox);
        output.innerHTML = result.rows.length ? table(result.columns, result.rows) : 'Query completed. Zero rows.';
      } catch (error) { output.textContent = error.message; }
    };
  }
  if (launch) launch.onclick = () => saveGuide(g.id,{returnY:window.scrollY});
  $('guidePredict').oninput = e => saveGuide(g.id,{prediction:e.target.value});
  document.querySelectorAll('input[name="guideCheck"]').forEach(input => input.onchange = () => saveGuide(g.id,{choice:Number(input.value)}));
  $('gradeGuide').onclick = () => {
    const feedback = $('guideFeedback'), button = $('gradeGuide');
    return runSqlAction(button, current, feedback, async () => {
      try {
        const sql = $('guideAnswer').value;
        const choice = guideState(g.id).choice;
        const check = projectChecks[g.id];
        const result = await runTrainingQuery(sql, g.sandbox ? 'tutorial-sandbox' : 'training', g.sandbox && {...g.sandbox,probe:schemaProbes[g.id]});
        if (current !== generation) return;
        const matches = gradeMatches(result, ...g.answer);
        let changedMatches = true;
        if (check) {
          const changed = await runTrainingQuery(sql, 'tutorial-sandbox', {...g.sandbox, setup:g.sandbox.setup+' '+check.change});
          if (current !== generation) return;
          changedMatches = gradeMatches(changed,g.answer[0],check.rows);
        }
        if (sql !== $('guideAnswer').value || choice !== guideState(g.id).choice) {
          feedback.textContent = 'Your answer changed. Check it again.';
          return;
        }
        const correct = choice === g.correct;
        const score = check ? Number(matches)+Number(changedMatches)+Number(correct)+'/3 · ' : '';
        if (!matches) feedback.textContent=score+'Compare the column headings, values, row count and order with the requested output.';
        else if (!changedMatches) feedback.textContent=score+'Changed dataset failed. '+check.criterion;
        else if (!correct) feedback.textContent=score+'Revisit the knowledge check.';
        else {
          saveGuide(g.id,check ? {passed:true,rubricVersion:2} : {passed:true});
          feedback.textContent=score+'Skill check passed.';
          window.EAMCertificates?.checkAndIssueCertificates({notify:true,origin:button});
        }
      } catch(error) { feedback.textContent=error.message; }
    });
  };
}
