// ============================================================
// Code.gs — Google Apps Script for Narayana Techno Schools
//           Cabinet Elections 2026–27
// ============================================================
//
// SETUP INSTRUCTIONS
// ─────────────────────────────────────────────────────────────
// 1. Go to https://sheets.google.com and create a NEW Google Sheet.
//    Name it: "NTS Cabinet Elections 2026-27"
//
// 2. Rename "Sheet1" tab to: Votes
//
// 3. Create a second sheet tab named: Config
//    In Config sheet add these rows exactly:
//      A1: votingLocked    B1: false
//      A2: adminPassword   B2: Narayana@Admin2026
//    (Change the password to something secure!)
//
// 4. Go to Extensions > Apps Script
//
// 5. Delete any existing code and paste this entire file.
//
// 6. Click Save (Ctrl+S), then Deploy > New Deployment
//    - Type: Web App
//    - Description: NTS Elections 2026-27
//    - Execute as: Me
//    - Who has access: Anyone
//    - Click Deploy and grant permissions when prompted
//
// 7. COPY the Web App URL shown. It looks like:
//    https://script.google.com/macros/s/AKfycb.../exec
//
// 8. Open app.js on your Netlify site and replace:
//       SCRIPT_URL: 'https://script.google.com/macros/s/YOUR_SCRIPT_ID_HERE/exec'
//    with your actual URL.
//    Do the same in admin.js.
//
// 9. IMPORTANT: After changing the script, always Deploy > Manage Deployments
//    and create a new version (not a new deployment) to update the live URL.
//
// AVAILABLE ACTIONS (all GET requests for CORS compatibility)
// ─────────────────────────────────────────────────────────────
//   ?action=getStatus                         — Check if voting is locked
//   ?action=checkVote&admissionNo=NTS001       — Check if admission no. voted
//   ?action=vote&name=...&admissionNo=...&...  — Submit a vote
//   ?action=getStats&pwd=...                  — Admin: get statistics
//   ?action=getResults&pwd=...                — Admin: get all vote records
//   ?action=lock&pwd=...                      — Admin: lock voting
//   ?action=unlock&pwd=...                    — Admin: unlock voting
//   ?action=reset&pwd=...                     — Admin: reset all votes
// ============================================================

const VOTES_SHEET  = 'Votes';
const CONFIG_SHEET = 'Config';

const HEADERS = [
  'Timestamp',
  'Student Name',
  'Admission Number',
  'Branch',
  'Head Boy',
  'Head Girl',
  'Sports Captain',
  'Sports Deputy Captain',
  'Cyber Sentinel',
  'Deputy Cyber Sentinel',
];

// ── Entry Point ───────────────────────────────────────────────
function doGet(e) {
  try {
    const action = e && e.parameter ? (e.parameter.action || '') : '';
    const params = e ? e.parameter : {};

    switch (action) {
      case 'getStatus':   return respond(handleGetStatus());
      case 'checkVote':   return respond(handleCheckVote(params));
      case 'vote':        return respond(handleVote(params));
      case 'getStats':    return respond(handleGetStats(params));
      case 'getResults':  return respond(handleGetResults(params));
      case 'lock':        return respond(handleLock(params));
      case 'unlock':      return respond(handleUnlock(params));
      case 'reset':       return respond(handleReset(params));
      default:            return respond({ success: false, error: 'Invalid action.' });
    }
  } catch (err) {
    return respond({ success: false, error: err.message });
  }
}

// ── Response Helper ───────────────────────────────────────────
function respond(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── Sheet Helpers ─────────────────────────────────────────────
function getSheet(name) {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('Sheet "' + name + '" not found. Please create it as per setup instructions.');
  return sheet;
}

function getConfig(key) {
  const sheet  = getSheet(CONFIG_SHEET);
  const values = sheet.getDataRange().getValues();
  for (const row of values) {
    if (String(row[0]).trim() === key) return row[1];
  }
  return null;
}

function setConfig(key, value) {
  const sheet  = getSheet(CONFIG_SHEET);
  const values = sheet.getDataRange().getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === key) {
      sheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value]);
}

function isVotingLocked() {
  const val = getConfig('votingLocked');
  return val === true || String(val).toLowerCase() === 'true';
}

function verifyAdmin(pwd) {
  if (!pwd) return false;
  const stored = getConfig('adminPassword');
  return String(pwd) === String(stored);
}

// ── Ensure Headers ────────────────────────────────────────────
function ensureHeaders() {
  const sheet = getSheet(VOTES_SHEET);
  const firstRow = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  const isEmpty  = firstRow.every(cell => !cell);
  if (isEmpty) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
}

// ── Action Handlers ───────────────────────────────────────────

function handleGetStatus() {
  return {
    success: true,
    locked:  isVotingLocked(),
    ts:      new Date().toISOString(),
  };
}

function handleCheckVote(params) {
  const admNo = String(params.admissionNo || '').trim().toLowerCase();
  if (!admNo) return { success: false, error: 'admissionNo is required.' };

  ensureHeaders();
  const sheet  = getSheet(VOTES_SHEET);
  const data   = sheet.getDataRange().getValues();
  const admIdx = HEADERS.indexOf('Admission Number');  // column index 2

  for (let i = 1; i < data.length; i++) {
    const rowAdmNo = String(data[i][admIdx] || '').trim().toLowerCase();
    if (rowAdmNo === admNo) {
      return { success: true, voted: true };
    }
  }
  return { success: true, voted: false };
}

function handleVote(params) {
  if (isVotingLocked()) {
    return { success: false, error: 'Voting is currently locked. Please contact your administrator.' };
  }

  const name                 = String(params.name                  || '').trim();
  const admissionNo          = String(params.admissionNo           || '').trim();
  const branch               = String(params.branch                || '').trim();
  const headBoy              = String(params.headBoy               || '').trim();
  const headGirl             = String(params.headGirl              || '').trim();
  const sportsCaptain        = String(params.sportsCaptain         || '').trim();
  const sportsDeputy         = String(params.sportsDeputy          || '').trim();
  const cyberSentinel        = String(params.cyberSentinel         || '').trim();
  const deputyCyberSentinel  = String(params.deputyCyberSentinel   || '').trim();

  // Validate all fields
  if (!name)                return { success: false, error: 'Student name is required.' };
  if (!admissionNo)         return { success: false, error: 'Admission number is required.' };
  if (!branch)              return { success: false, error: 'Branch is required.' };
  if (!headBoy)             return { success: false, error: 'Head Boy selection is required.' };
  if (!headGirl)            return { success: false, error: 'Head Girl selection is required.' };
  if (!sportsCaptain)       return { success: false, error: 'Sports Captain selection is required.' };
  if (!sportsDeputy)        return { success: false, error: 'Sports Deputy Captain selection is required.' };
  if (!cyberSentinel)       return { success: false, error: 'Cyber Sentinel selection is required.' };
  if (!deputyCyberSentinel) return { success: false, error: 'Deputy Cyber Sentinel selection is required.' };

  ensureHeaders();

  // Duplicate check
  const sheet  = getSheet(VOTES_SHEET);
  const data   = sheet.getDataRange().getValues();
  const admIdx = HEADERS.indexOf('Admission Number');

  for (let i = 1; i < data.length; i++) {
    const existing = String(data[i][admIdx] || '').trim().toLowerCase();
    if (existing === admissionNo.toLowerCase()) {
      return { success: false, error: 'This admission number has already been used to vote.' };
    }
  }

  // Append vote
  const timestamp = new Date().toISOString();
  sheet.appendRow([
    timestamp,
    name,
    admissionNo,
    branch,
    headBoy,
    headGirl,
    sportsCaptain,
    sportsDeputy,
    cyberSentinel,
    deputyCyberSentinel,
  ]);

  return { success: true, message: 'Vote recorded successfully.', timestamp };
}

function handleGetStats(params) {
  if (!verifyAdmin(params.pwd)) return { success: false, error: 'Unauthorized.' };

  ensureHeaders();
  const sheet  = getSheet(VOTES_SHEET);
  const data   = sheet.getDataRange().getValues();

  if (data.length <= 1) {
    return {
      success:         true,
      totalVotes:      0,
      branchStats:     {},
      positionResults: {},
      locked:          isVotingLocked(),
      lastVote:        null,
    };
  }

  const headers = data[0];
  const votes   = data.slice(1);

  const branchIdx   = headers.indexOf('Branch');
  const positions   = [
    'Head Boy','Head Girl','Sports Captain',
    'Sports Deputy Captain','Cyber Sentinel','Deputy Cyber Sentinel',
  ];

  const branchStats          = {};
  const positionResults      = {};
  const branchPositionResults = {};
  positions.forEach(p => (positionResults[p] = {}));

  votes.forEach(row => {
    const branch = String(row[branchIdx] || '').trim();
    if (branch) {
      branchStats[branch] = (branchStats[branch] || 0) + 1;
      if (!branchPositionResults[branch]) {
        branchPositionResults[branch] = {};
        positions.forEach(p => (branchPositionResults[branch][p] = {}));
      }
    }

    positions.forEach(pos => {
      const idx       = headers.indexOf(pos);
      const candidate = idx >= 0 ? String(row[idx] || '').trim() : '';
      if (candidate) {
        positionResults[pos][candidate] = (positionResults[pos][candidate] || 0) + 1;
        if (branch) {
          branchPositionResults[branch][pos][candidate] = (branchPositionResults[branch][pos][candidate] || 0) + 1;
        }
      }
    });
  });

  const lastRow     = votes[votes.length - 1];
  const tsIdx       = headers.indexOf('Timestamp');
  const lastVote    = lastRow && tsIdx >= 0 ? lastRow[tsIdx] : null;

  return {
    success:              true,
    totalVotes:           votes.length,
    branchStats,
    positionResults,
    branchPositionResults,
    locked:               isVotingLocked(),
    lastVote:             lastVote ? (lastVote instanceof Date ? lastVote.toISOString() : String(lastVote)) : null,
  };
}

function handleGetResults(params) {
  if (!verifyAdmin(params.pwd)) return { success: false, error: 'Unauthorized.' };

  ensureHeaders();
  const sheet   = getSheet(VOTES_SHEET);
  const data    = sheet.getDataRange().getValues();

  if (data.length <= 1) return { success: true, votes: [], headers: HEADERS };

  const headers = data[0];
  const votes   = data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = row[i] instanceof Date ? row[i].toISOString() : (row[i] || '');
    });
    return obj;
  });

  return { success: true, votes, headers, locked: isVotingLocked() };
}

function handleLock(params) {
  if (!verifyAdmin(params.pwd)) return { success: false, error: 'Unauthorized.' };
  setConfig('votingLocked', 'true');
  return { success: true, message: 'Voting locked successfully.', locked: true };
}

function handleUnlock(params) {
  if (!verifyAdmin(params.pwd)) return { success: false, error: 'Unauthorized.' };
  setConfig('votingLocked', 'false');
  return { success: true, message: 'Voting unlocked successfully.', locked: false };
}

function handleReset(params) {
  if (!verifyAdmin(params.pwd)) return { success: false, error: 'Unauthorized.' };

  const sheet = getSheet(VOTES_SHEET);
  sheet.clearContents();
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  sheet.setFrozenRows(1);

  return { success: true, message: 'Election data reset successfully. All votes have been deleted.' };
}
