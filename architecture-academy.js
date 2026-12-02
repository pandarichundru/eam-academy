/**
 * architecture-academy.js — EAM Technical Architecture Explorer (#architecture)
 * & Centralized Symptom-Based Troubleshooting Academy (#troubleshoot)
 */
'use strict';

(function (global) {
  const ARCH_OPERATIONS = [
    {
      id: 'create-wo',
      title: 'Creating a work order',
      layerSummary: 'UI Form → Org/Group Auth → Event Key Generation → R5EVENTS + R5ACTIVITIES',
      stages: [
        ['1. User Interface', 'Conceptual', 'Planner opens Work > Work Orders, selects Equipment (P-101A), Type, Priority, and Organization (PLANT01).'],
        ['2. App Validation & Security', 'Conceptual', 'Application checks user organization membership, screen insert rights, and equipment active status.'],
        ['3. Configuration & Defaults', 'Installation-specific', 'Installation parameters and equipment defaults populate Cost Code, Department, and initial Status (e.g., Open / Work Request).'],
        ['4. Flex SQL / Triggers', 'Verified pattern', 'Optional Flex SQL or R5EVENTS database triggers validate custom mandatory fields or propagate asset attributes.'],
        ['5. Database Tables', 'Verified schema', 'Inserts header row in R5EVENTS (PK: EVT_CODE) and planned task rows in R5ACTIVITIES (PK: ACT_EVENT, ACT_ACT).'],
        ['6. Observable Result', 'Verified', 'Work order appears in Work Orders list and Equipment History; ready for scheduling, labor, and part issues.']
      ],
      lessons: ['INTRO05', 'L058', 'L068'],
      tables: ['R5EVENTS', 'R5ACTIVITIES', 'R5OBJECTS'],
      sql: 'L127'
    },
    {
      id: 'update-equip',
      title: 'Updating equipment',
      layerSummary: 'Equipment Screen → Hierarchy/Class Validation → R5OBJECTS + R5STRUCTURES',
      stages: [
        ['1. User Interface', 'Conceptual', 'Engineer updates Equipment (P-101A) status, criticality, or parent position (CW-DUTY).'],
        ['2. App Validation & Security', 'Conceptual', 'Validates organization scope, unique asset/serial identity, and non-circular parent hierarchy.'],
        ['3. Configuration & Defaults', 'Installation-specific', 'Class-specific attributes and user-defined fields apply based on Equipment Class.'],
        ['4. Flex SQL / Triggers', 'Verified pattern', 'Audit/history triggers record attribute changes and structure moves.'],
        ['5. Database Tables', 'Verified schema', 'Updates R5OBJECTS (PK: OBJ_CODE, OBJ_ORG) and parent-child links in R5STRUCTURES.'],
        ['6. Observable Result', 'Verified', 'Hierarchy tree reflects new parent/position while preserving historical work orders on the physical unit.']
      ],
      lessons: ['L012', 'L013', 'L020'],
      tables: ['R5OBJECTS', 'R5STRUCTURES'],
      sql: 'L128'
    },
    {
      id: 'issue-part',
      title: 'Issuing a part',
      layerSummary: 'Issue Screen → Store/Stock Check → R5TRANSACTIONS + R5TRANSLINES + R5STOCK',
      stages: [
        ['1. User Interface', 'Conceptual', 'Storekeeper issues 1 × SEAL-25 from MAIN store against WO-214 Activity 10.'],
        ['2. App Validation & Security', 'Conceptual', 'Verifies Store rights, sufficient on-hand/available stock in MAIN, and open Work Order status.'],
        ['3. Configuration & Defaults', 'Installation-specific', 'Valuation method (FIFO/LIFO/Average) and GL account rules determine cost posting.'],
        ['4. Flex SQL / Triggers', 'Verified pattern', 'Transaction logic decrements store balance and updates work-order material cost.'],
        ['5. Database Tables', 'Verified schema', 'Inserts R5TRANSACTIONS + R5TRANSLINES, updates R5STOCK (PK: STO_PART, STO_STORE) and R5EVENTCOST.'],
        ['6. Observable Result', 'Verified', 'MAIN on-hand drops by 1; WO-214 Cost Review reflects the material charge.']
      ],
      lessons: ['L037', 'L046', 'L077'],
      tables: ['R5TRANSACTIONS', 'R5TRANSLINES', 'R5STOCK', 'R5EVENTCOST'],
      sql: 'L132'
    },
    {
      id: 'receive-po',
      title: 'Receiving a purchase order',
      layerSummary: 'PO Receipt → Line/UOM Match → R5RECEIPTS + R5ORDERLINES + R5STOCK',
      stages: [
        ['1. User Interface', 'Conceptual', 'Receiver records delivery of 3 seals against PO-301 Line 1 (ordered: 5).'],
        ['2. App Validation & Security', 'Conceptual', 'Checks PO Approved status, receiving store match, and over-receipt tolerance.'],
        ['3. Configuration & Defaults', 'Installation-specific', 'UOP-to-UOM conversion factor converts purchase units into storeroom stock units.'],
        ['4. Flex SQL / Triggers', 'Verified pattern', 'Receipt posting updates received quantity and triggers inspection if required.'],
        ['5. Database Tables', 'Verified schema', 'Inserts R5RECEIPTS (REC_ORDER, REC_ORDLINE), updates R5ORDERLINES and R5STOCK.'],
        ['6. Observable Result', 'Verified', 'Ordered remains 5, Received becomes 3, Outstanding becomes 2; stock increases by 3.']
      ],
      lessons: ['L052', 'L053', 'L143'],
      tables: ['R5ORDERS', 'R5ORDERLINES', 'R5RECEIPTS', 'R5STOCK'],
      sql: 'L133'
    },
    {
      id: 'book-labour',
      title: 'Booking labour',
      layerSummary: 'Book Labor → Trade/Activity Validation → R5BOOKEDHOURS + R5EVENTCOST',
      stages: [
        ['1. User Interface', 'Conceptual', 'Technician books 2.0 regular hours on WO-101 Activity 10.'],
        ['2. App Validation & Security', 'Conceptual', 'Validates employee active status, trade rate, and work-order/activity eligibility.'],
        ['3. Configuration & Defaults', 'Installation-specific', 'Trade rate table and overtime multipliers compute labor cost.'],
        ['4. Flex SQL / Triggers', 'Verified pattern', 'Posting rolls labor hours and cost into work-order cost summary.'],
        ['5. Database Tables', 'Verified schema', 'Inserts R5BOOKEDHOURS (BOO_EVENT, BOO_ACT) and updates R5EVENTCOST.'],
        ['6. Observable Result', 'Verified', 'Activity 10 actual hours increase by 2.0; Cost Review Labor Actual updates.']
      ],
      lessons: ['L068', 'L077', 'L152'],
      tables: ['R5BOOKEDHOURS', 'R5ACTIVITIES', 'R5EVENTCOST'],
      sql: 'L130'
    },
    {
      id: 'gen-pm',
      title: 'Generating PM work orders',
      layerSummary: 'PM Batch/Release → Due Window & Blocking Check → R5PPMS → R5EVENTS',
      stages: [
        ['1. User Interface / Batch', 'Conceptual', 'Planner runs PM Work Order Generation for schedule PUMP30 (30-day interval).'],
        ['2. App Validation & Security', 'Conceptual', 'Checks PM schedule Active status, equipment association, and open-PM blocking rules.'],
        ['3. Configuration & Defaults', 'Installation-specific', 'Lead time window and meter/calendar rules determine due date eligibility.'],
        ['4. Flex SQL / Triggers', 'Verified pattern', 'Copies planned activities, material lists, and permits onto the new order.'],
        ['5. Database Tables', 'Verified schema', 'Reads R5PPMS / R5PPMACTS and inserts new rows into R5EVENTS + R5ACTIVITIES.'],
        ['6. Observable Result', 'Verified', 'New PM work order appears in Open list; next due date advances per schedule policy.']
      ],
      lessons: ['L082', 'L084', 'L085'],
      tables: ['R5PPMS', 'R5PPMACTS', 'R5EVENTS'],
      sql: 'L127'
    },
    {
      id: 'update-status',
      title: 'Updating a status',
      layerSummary: 'Status Dropdown → Org + Group + From→To Auth → State Transition',
      stages: [
        ['1. User Interface', 'Conceptual', 'User attempts to change Requisition 201 from Unfinished to Approved.'],
        ['2. App Validation & Security', 'Conceptual', 'Evaluates intersection of Organization scope, Group screen rights, and Status Authorization.'],
        ['3. Configuration & Defaults', 'Installation-specific', 'Approval limits and mandatory closeout fields (closing codes, actuals) are enforced.'],
        ['4. Flex SQL / Triggers', 'Verified pattern', 'Pre-transition Flex SQL or triggers can block invalid transitions with custom messages.'],
        ['5. Database Tables', 'Verified schema', 'Checks R5AUTHS and updates status column on R5REQUISITIONS / R5EVENTS.'],
        ['6. Observable Result', 'Verified', 'Status advances to Approved or displays exact authorization/validation block.']
      ],
      lessons: ['L117', 'L118', 'L119'],
      tables: ['R5REQUISITIONS', 'R5EVENTS', 'R5AUTHS'],
      sql: 'L135'
    },
    {
      id: 'send-integration',
      title: 'Sending an integration message',
      layerSummary: 'Record Save → Event/Outbox Trigger → Payload Mapping → External Queue',
      stages: [
        ['1. User Interface / Event', 'Conceptual', 'User saves an updated asset or work order in EAM.'],
        ['2. App Validation & Security', 'Conceptual', 'Transaction commits cleanly before outbound message generation.'],
        ['3. Configuration & Defaults', 'Installation-specific', 'BOD/REST/ION configuration selects fields and target endpoint.'],
        ['4. Flex SQL / Triggers', 'Verified pattern', 'Outbound queue / trigger captures record key and change watermark.'],
        ['5. Database Tables', 'Conceptual', 'Records outbound message in integration outbox/queue tables for retry-safe delivery.'],
        ['6. Observable Result', 'Verified', 'Downstream BI/ERP receives mapped payload; failures appear in error queue.']
      ],
      lessons: ['L123', 'L126', 'L146'],
      tables: ['R5EVENTS', 'R5OBJECTS'],
      sql: null
    }
  ];

  const TROUBLESHOOT_CASES = [
    {
      id: 'wo-close',
      symptom: 'Work order cannot be closed',
      causes: ['Open child work orders or unbooked/unfinished activities', 'Missing mandatory closing codes (Problem / Failure / Cause / Action)', 'Pending unapproved labor or open purchase requisitions'],
      evidence: 'Check Activities tab, Child Work Orders tab, Closing Codes, and Status Authorization rules.',
      sql: 'SELECT ACT_EVENT, ACT_ACT, ACT_EST FROM R5ACTIVITIES WHERE ACT_EVENT = 101;',
      rootCause: 'Closeout validation enforces all mandatory completion fields and child-order prerequisites before allowing Closed status.',
      resolution: 'Complete missing closing codes, close child orders, or verify user group status authorization for -> Closed.',
      prevention: 'Use a pre-closeout checklist in Work Management and train supervisors on closeout prerequisites.',
      lessons: ['L077', 'L153'],
      workshop: 'Work management'
    },
    {
      id: 'screen-access',
      symptom: 'User cannot access a screen or approve a status',
      causes: ['User lacks Organization membership for the record’s org', 'Security Group lacks screen Select/Update rights', 'Status Authorization (From -> To) missing for that Security Group'],
      evidence: 'Compare User Setup (Orgs), Group Screen Permissions, and Status Authorizations for the exact record.',
      sql: 'SELECT REQ_CODE, ORG_DESC, REQ_STATUS FROM R5REQUISITIONS r JOIN R5ORGANIZATION o ON o.ORG_CODE = r.REQ_ORG;',
      rootCause: 'Read visibility and status-change authority are separate permissions; missing org or transition rights hide the action.',
      resolution: 'Grant the exact organization, screen permission, or From->To status transition in training and retest.',
      prevention: 'Run negative and positive role tests during UAT before go-live.',
      lessons: ['L117', 'L118', 'L119'],
      workshop: 'Administration'
    },
    {
      id: 'stock-mismatch',
      symptom: 'Part quantity does not match / unexpected shortage',
      causes: ['Viewing enterprise-wide stock instead of store-scoped MAIN balance', 'Hard reservations on pick lists reducing Available below On-Hand', 'Unposted transfer or pending receipt not yet in destination store'],
      evidence: 'Inspect R5STOCK at (STO_PART, STO_STORE) grain and aggregate R5RESERVATIONS by (RES_PART, RES_STORE).',
      sql: 'SELECT s.STO_PART, s.STO_STORE, s.STO_QTY, COALESCE(SUM(r.RES_QTY),0) AS reserved, s.STO_QTY - COALESCE(SUM(r.RES_QTY),0) AS available FROM R5STOCK s LEFT JOIN R5RESERVATIONS r ON r.RES_PART = s.STO_PART AND r.RES_STORE = s.STO_STORE GROUP BY s.STO_PART, s.STO_STORE, s.STO_QTY;',
      rootCause: 'Available stock is strictly store-scoped: On-Hand minus Store-Specific Reservations.',
      resolution: 'Reconcile store-level reservations and issue/transfer stock from the store holding unreserved balance.',
      prevention: 'Always group reservations by Part + Store before joining to R5STOCK.',
      lessons: ['L037', 'L041', 'L046'],
      workshop: 'Materials and inventory'
    },
    {
      id: 'pm-missing',
      symptom: 'PM work order was not generated',
      causes: ['PM schedule is Inactive or equipment association is missing/out of org', 'Prior PM work order is still Open and blocking next generation', 'Current date or meter reading is outside the generation lead window'],
      evidence: 'Check PM Schedule status, Equipment tab due date, and existing open PM orders on that asset.',
      sql: 'SELECT EVT_CODE, EVT_OBJECT, EVT_STATUS FROM R5EVENTS WHERE EVT_OBJECT = \'PUMP-001\' ORDER BY EVT_CODE;',
      rootCause: 'PM generation requires all four eligibility gates (Active schedule, valid asset link, due window, no blocking open order).',
      resolution: 'Close or complete the blocking open order, or fix the equipment association due date before rerunning.',
      prevention: 'Review open PM backlog weekly instead of blindly rerunning batch generation.',
      lessons: ['L082', 'L084', 'L085'],
      workshop: 'Preventive maintenance'
    },
    {
      id: 'dup-report',
      symptom: 'Duplicate records or inflated costs appear in reports',
      causes: ['Joining parent table directly to 1:N child table (activities, receipts, bookings) without pre-aggregation', 'Joining R5BOOKEDHOURS directly to R5TRANSLINES causing Cartesian fan-out', 'Using SUM(DISTINCT cost) instead of aggregating by primary key'],
      evidence: 'List distinct parent IDs first as a control set, then compare row count after each JOIN.',
      sql: 'SELECT a.ACT_EVENT, a.ACT_ACT, a.ACT_EST, COALESCE(SUM(b.BOO_HOURS),0) AS actual FROM R5ACTIVITIES a LEFT JOIN R5BOOKEDHOURS b ON b.BOO_EVENT = a.ACT_EVENT AND b.BOO_ACT = a.ACT_ACT GROUP BY a.ACT_EVENT, a.ACT_ACT, a.ACT_EST;',
      rootCause: 'Every 1:N join shifts output grain to the child table unless child rows are pre-aggregated in a CTE.',
      resolution: 'Pre-aggregate each child stream independently at parent key grain before joining.',
      prevention: 'Verify row counts against a single-table control query before publishing any report.',
      lessons: ['L129', 'L130', 'L133'],
      workshop: 'Database and SQL'
    },
    {
      id: 'dataspy-empty',
      symptom: 'Dataspy returns no records',
      causes: ['Saved Dataspy filter retains restrictive status, date, or organization criteria', 'User active organization differs from the record’s organization', 'Searching by description typo instead of unique record key'],
      evidence: 'Reset to Default/All Records Dataspy and search by exact record ID + Organization.',
      sql: 'SELECT EVT_CODE, EVT_OBJECT, EVT_STATUS FROM R5EVENTS WHERE EVT_CODE = 101;',
      rootCause: 'Active screen filters exclude valid records without raising an error.',
      resolution: 'Clear saved filter criteria one condition at a time and confirm organization scope.',
      prevention: 'Verify record ID + organization before escalating missing-record tickets.',
      lessons: ['L002', 'L008'],
      workshop: 'Fundamentals'
    }
  ];

  function architecturePage(selectedId) {
    const op = ARCH_OPERATIONS.find(x => x.id === selectedId) || ARCH_OPERATIONS[0];
    const tabs = '<div class="row mb-md">' + ARCH_OPERATIONS.map(x =>
      `<a class="button${x.id === op.id ? ' primary' : ''}" href="#architecture/${E(x.id)}">${E(x.title)}</a>`
    ).join('') + '</div>';

    const stagesHtml = '<div class="arch-flow">' + op.stages.map(([stage, badge, desc]) =>
      `<div class="panel arch-stage"><div class="row between mb-sm"><strong>${E(stage)}</strong><span class="pill">${E(badge)}</span></div><p>${E(desc)}</p></div>`
    ).join('') + '</div>';

    return H('Technical Architecture', 'EAM Execution & Architecture Tracer', 'Trace how an EAM operation moves from UI screen through validation, configuration, logic, and database records. Conceptual layers are explicitly distinguished from verified schema facts.')
      + tabs
      + `<section class="panel mb-md"><h2>${E(op.title)}</h2><p class="muted mb-sm">${E(op.layerSummary)}</p>${stagesHtml}</section>`
      + `<section class="section"><h2>Connected Lessons, Tables &amp; SQL</h2><div class="row">${op.lessons.map(lid => A('lesson/' + lid, 'Lesson ' + lid, 'button')).join('')}${op.tables.map(t => A('table/' + U(t), 'Table ' + t, 'button')).join('')}${op.sql ? A('sql/' + op.sql, 'Run SQL ' + op.sql, 'button primary') : ''}</div></section>`;
  }

  function troubleshootPage(selectedId) {
    const item = TROUBLESHOOT_CASES.find(x => x.id === selectedId) || TROUBLESHOOT_CASES[0];
    const nav = '<div class="row mb-md">' + TROUBLESHOOT_CASES.map(x =>
      `<a class="button${x.id === item.id ? ' primary' : ''}" href="#troubleshoot/${E(x.id)}">${E(x.symptom)}</a>`
    ).join('') + '</div>';

    return H('Root-Cause Academy', 'Troubleshooting by Symptom', 'Investigate real EAM failures systematically: Symptom → Possible Causes → Evidence → Diagnostic SQL → Root Cause → Prevention.')
      + nav
      + `<section class="panel mb-md"><h2>${E(item.symptom)}</h2>`
      + `<h3>Possible causes</h3><ul>${item.causes.map(c => `<li>${E(c)}</li>`).join('')}</ul>`
      + `<h3>Evidence to inspect</h3><p>${E(item.evidence)}</p>`
      + `<h3>Diagnostic SQL (Training DB)</h3><pre>${E(item.sql)}</pre>`
      + `<div class="note ok mt-sm"><div><strong>Confirmed root cause:</strong> ${E(item.rootCause)}</div></div>`
      + `<p class="mt-sm"><strong>Resolution:</strong> ${E(item.resolution)}</p>`
      + `<p><strong>Prevention:</strong> ${E(item.prevention)}</p>`
      + `<div class="row mt-md">${item.lessons.map(lid => A('lesson/' + lid, 'Lesson ' + lid, 'button')).join('')}${item.workshop ? A('workshop/' + U(item.workshop), item.workshop + ' Workshop', 'button primary') : ''}</div></section>`;
  }

  global.EAMArchitecture = {
    ARCH_OPERATIONS,
    TROUBLESHOOT_CASES,
    architecturePage,
    troubleshootPage
  };
})(window);
