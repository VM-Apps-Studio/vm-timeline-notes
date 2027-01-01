const STRINGS = {
  hi: { add: 'नई कड़ी', empty: 'अभी कोई कड़ी नहीं है। + दबाकर पहली बात लिखें।', title: 'शीर्षक (खाली छोड़ सकते हैं)',
    body: 'यहाँ लिखें…', untitled: 'नई कड़ी', saving: 'Save हो रहा है…', saved: 'Save हो गया', failed: 'Save नहीं हुआ। text copy करके app दोबारा खोलें।',
    del: 'हटाएँ', deleted: 'कड़ी हटा दी गई', undo: 'वापस लाएँ', lang: 'EN', theme: 'Theme बदलें', loadFail: 'Data नहीं खुल सका',
    bold: 'मोटा', heading: 'उप-शीर्षक', bullets: 'Bullet सूची', numbers: 'क्रमांक सूची', check: 'Checklist',
    addSection: '+ नया हिस्सा', today: 'आज जोड़ें', log: 'Access log', created: 'बनाई', open: 'खोली', edit: 'बदली',
    search: 'सभी कड़ियों में खोजें', dateFilter: 'तारीख से खोजें', upto: 'इस तारीख तक', day: 'सिर्फ़ उस दिन', month: 'सिर्फ़ उस महीने', range: 'से – तक',
    dateFrom: 'तारीख', dateTo: 'अंतिम तारीख', byCount: 'क्रम: ज़्यादा गिनती', byDate: 'क्रम: तारीख', clear: 'साफ़ करें',
    hint: 'पुराने हिस्से में किया बदलाव उसी हिस्से की तारीख में गिना जाता है।', outside: 'चुनी अवधि के बाहर', matches: 'बार मिला',
    results: 'कड़ियाँ मिलीं', noMatch: 'कुछ नहीं मिला। शब्द या तारीख बदलकर देखें।', prev: 'पिछला', next: 'अगला',
    back: 'वापस', more: 'और विकल्प' },
  en: { add: 'New entry', empty: 'No entries yet. Tap + to write the first one.', title: 'Heading (optional)',
    body: 'Write here…', untitled: 'New entry', saving: 'Saving…', saved: 'Saved', failed: 'Not saved. Copy your text and reopen the app.',
    del: 'Delete', deleted: 'Entry deleted', undo: 'Undo', lang: 'HI', theme: 'Change theme', loadFail: 'Could not open your data',
    bold: 'Bold', heading: 'Subheading', bullets: 'Bullet list', numbers: 'Numbered list', check: 'Checklist',
    addSection: '+ New part', today: 'Add today', log: 'Access log', created: 'Created', open: 'Opened', edit: 'Edited',
    search: 'Search all entries', dateFilter: 'Search by date', upto: 'Up to date', day: 'Only that day', month: 'Only that month', range: 'From – To',
    dateFrom: 'Date', dateTo: 'End date', byCount: 'Order: most matches', byDate: 'Order: date', clear: 'Clear',
    hint: 'Edits inside an old part keep that part’s date.', outside: 'outside chosen period', matches: 'matches',
    results: 'entries found', noMatch: 'Nothing found. Try another word or date.', prev: 'Previous', next: 'Next',
    back: 'Back', more: 'More options' }
};
Object.assign(STRINGS.hi, { mainPage: 'मेरे notes', pages: 'पन्ने', newPage: 'नया पन्ना', rename: 'नाम बदलें', lock: 'Lock करें', unlock: 'Lock खोलें', delPage: 'पन्ना हटाएँ',
  pageAsk: 'पन्ने का नाम', confirmPage: 'पन्ना हटेगा और उसकी कड़ियाँ Trash में जाएँगी। जारी रखें?', newYear: 'नया साल है। नया पन्ना बनाएँ?',
  goDate: 'तारीख पर जाएँ', top: 'सबसे ऊपर', bottom: 'सबसे नीचे', oldFirst: 'पुरानी पहले', newFirst: 'नई पहले', trash: 'Trash', forever: 'हमेशा के लिए हटाएँ',
  confirmForever: 'यह कड़ी वापस नहीं आएगी। हटाएँ?', close: 'बंद करें', pin: 'Pin', unpin: 'Pin हटाएँ', pinned: 'Pin की हुई', tags: 'Tags', tagsAsk: 'Tags, comma से अलग करें',
  move: 'पन्ना बदलें', color: 'रंग', anyColor: 'सभी रंग', allPages: 'सभी पन्नों में' });
Object.assign(STRINGS.en, { mainPage: 'My notes', pages: 'Pages', newPage: 'New page', rename: 'Rename', lock: 'Lock', unlock: 'Unlock', delPage: 'Delete page',
  pageAsk: 'Page name', confirmPage: 'The page is removed and its entries go to Trash. Continue?', newYear: 'It’s a new year. Start a new page?',
  goDate: 'Go to date', top: 'Top', bottom: 'Bottom', oldFirst: 'Oldest first', newFirst: 'Newest first', trash: 'Trash', forever: 'Delete forever',
  confirmForever: 'This entry cannot be recovered. Delete?', close: 'Close', pin: 'Pin', unpin: 'Unpin', pinned: 'Pinned', tags: 'Tags', tagsAsk: 'Tags, separated by commas',
  move: 'Move to page', color: 'Color', anyColor: 'All colors', allPages: 'All pages' });
Object.assign(STRINGS.hi, { settings: 'Settings', backup: 'Backup लें', restore: 'Backup से वापस लाएँ', lastBackup: 'पिछला backup', never: 'कभी नहीं', txt: 'TXT', csv: 'CSV', print: 'Print / PDF',
  setPin: 'PIN लगाएँ', removePin: 'PIN हटाएँ', erase: 'सारा data मिटाएँ', eraseAsk: 'सारी कड़ियाँ और पन्ने मिट जाएँगे। जारी रखें?', badFile: 'यह सही backup file नहीं है।',
  entriesIn: 'कड़ियाँ', pagesIn: 'पन्ने', restoreAsk: 'वापस लाएँ?', replaceAsk: 'OK = पुराना data हटाकर बदलें। Cancel = दोनों को मिलाएँ।', replaceSure: 'पक्का? यह वापस नहीं होगा।',
  enterPin: 'PIN डालें', openApp: 'खोलें', wrongPin: 'गलत PIN', forgot: 'PIN भूल गए? सब मिटाएँ', newPin: 'नया PIN (4 से 8 अंक)', again: 'PIN दोबारा डालें', pinRule: 'PIN नहीं लगा: 4 से 8 अंक, दोनों बार एक जैसे।',
  pinNote: 'यह सिर्फ़ screen lock है, encryption नहीं। PIN भूलने पर data मिटाकर backup से लाना होगा।', onDay: 'पिछले सालों में आज', backupDue: '7 दिन से backup नहीं लिया', share: 'Share', copied: 'Copy हो गया',
  help: 'Data सिर्फ़ इसी phone में रहता है। App या browser का data मिटाने पर notes मिट जाएँगे, इसलिए backup लेते रहें।' });
Object.assign(STRINGS.en, { settings: 'Settings', backup: 'Backup', restore: 'Restore from backup', lastBackup: 'Last backup', never: 'never', txt: 'TXT', csv: 'CSV', print: 'Print / PDF',
  setPin: 'Set PIN', removePin: 'Remove PIN', erase: 'Erase all data', eraseAsk: 'All entries and pages will be erased. Continue?', badFile: 'This is not a valid backup file.',
  entriesIn: 'entries', pagesIn: 'pages', restoreAsk: 'Restore?', replaceAsk: 'OK = replace current data. Cancel = merge both.', replaceSure: 'Are you sure? This cannot be undone.',
  enterPin: 'Enter PIN', openApp: 'Open', wrongPin: 'Wrong PIN', forgot: 'Forgot PIN? Erase all', newPin: 'New PIN (4 to 8 digits)', again: 'Enter PIN again', pinRule: 'PIN not set: 4 to 8 digits, typed the same twice.',
  pinNote: 'This is a screen lock, not encryption. If you forget it, erase data and restore a backup.', onDay: 'On this day', backupDue: 'No backup for 7 days', share: 'Share', copied: 'Copied',
  help: 'Data stays only on this phone. Clearing app or browser data removes your notes, so keep backups.' });
export const prefs = {
  get: (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }
};
let lang = prefs.get('lang', 'hi');
export const t = key => STRINGS[lang][key];
export function toggleLang() { lang = lang === 'hi' ? 'en' : 'hi'; prefs.set('lang', lang); }
export const currentLang = () => lang;

Object.assign(STRINGS.hi, { checkUpdate: 'अपडेट जाँचें', updateNativeOnly: 'अपडेट जाँच Android APK में उपलब्ध है।' });
Object.assign(STRINGS.en, { checkUpdate: 'Check for Updates', updateNativeOnly: 'Update check is available in the Android APK.' });

Object.assign(STRINGS.hi, {
  italic: 'तिरछा', underline: 'रेखांकित', textColor: 'टेक्स्ट रंग',
  undoEdit: 'Undo', redoEdit: 'Redo', closeSearch: 'खोज बंद करें', colorDefault: 'सामान्य'
});
Object.assign(STRINGS.en, {
  italic: 'Italic', underline: 'Underline', textColor: 'Text color',
  undoEdit: 'Undo', redoEdit: 'Redo', closeSearch: 'Close search', colorDefault: 'Default'
});

Object.assign(STRINGS.hi, {
  navTimeline: 'टाइमलाइन', navManage: 'प्रबंधन', navApp: 'ऐप और अपडेट',
  eraseTitle: 'सारा डेटा मिटाने की सुरक्षा जाँच',
  eraseImpact: 'यह हमेशा के लिए मिट जाएगा:',
  eraseTrashIn: 'Trash आइटम',
  eraseBackupFirst: 'पहले Backup सेव करें',
  eraseBackupDone: 'Backup सेव हो गया है।',
  eraseTypeHint: 'पुष्टि करने के लिए नीचे DELETE लिखें:',
  eraseHoldHint: 'अंतिम चरण: मिटाने के लिए बटन को 3 सेकंड दबाए रखें।',
  eraseHoldBtn: 'मिटाने के लिए 3 सेकंड दबाए रखें',
  eraseHolding: 'दबाए रखें…',
  eraseNeedPin: 'सारा डेटा मिटाने के लिए पहले वर्तमान PIN डालें।'
});
Object.assign(STRINGS.en, {
  navTimeline: 'Timeline', navManage: 'Manage', navApp: 'App & Updates',
  eraseTitle: 'Protected Erase All Check',
  eraseImpact: 'This will be permanently deleted:',
  eraseTrashIn: 'Trash items',
  eraseBackupFirst: 'Save Backup First',
  eraseBackupDone: 'Backup saved.',
  eraseTypeHint: 'Type DELETE below to unlock:',
  eraseHoldHint: 'Final step: Press and hold for 3 seconds to erase.',
  eraseHoldBtn: 'Hold 3s to Erase All',
  eraseHolding: 'Keep holding…',
  eraseNeedPin: 'Enter your current PIN first to erase all data.'
});

Object.assign(STRINGS.hi, {
  cpHue: 'रंग (Hue)', cpTone: 'हल्का / गहरा (Tone)', cpApply: 'लगाएँ',
  actionFailed: 'यह काम पूरा नहीं हो सका। कृपया दोबारा प्रयास करें।',
  replace: 'बदलें', merge: 'मिलाएँ'
});
Object.assign(STRINGS.en, {
  cpHue: 'Hue', cpTone: 'Light / Dark Tone', cpApply: 'Apply',
  actionFailed: 'Could not complete this action. Please try again.',
  replace: 'Replace', merge: 'Merge'
});

Object.assign(STRINGS.hi, {
  notebooks: 'नोटबुक', searchNotebooks: 'नोटबुक खोजें…', noNotebooks: 'कोई नोटबुक नहीं मिली।',
  shareTitle: 'फ़ॉर्मेट चुनें', shareAsMd: 'Markdown (.md)', shareAsMdHint: 'हेडिंग, बोल्ड, लिस्ट व चेकलिस्ट सहित साफ़ फ़ॉर्मेट',
  shareAsTxt: 'Plain Text (.txt)', shareAsTxtHint: 'सीधा टेक्स्ट (WhatsApp या SMS के लिए आसान)',
  activePage: 'चालू नोटबुक', navQuick: 'उपकरण'
});
Object.assign(STRINGS.en, {
  notebooks: 'Notebooks', searchNotebooks: 'Search notebooks…', noNotebooks: 'No notebooks found.',
  shareTitle: 'Choose Share Format', shareAsMd: 'Markdown (.md)', shareAsMdHint: 'Well-formatted with headings, bold, lists & checklists',
  shareAsTxt: 'Plain Text (.txt)', shareAsTxtHint: 'Simple text (best for WhatsApp or SMS)',
  activePage: 'Current notebook', navQuick: 'Tools'
});

Object.assign(STRINGS.hi, {
  stBackupSec: 'बैकअप और रीस्टोर', stBackupHint: 'सभी नोट्स और नोटबुक की सुरक्षित JSON कॉपी बनाएँ',
  stRestoreHint: 'पुरानी बैकअप फ़ाइल चुनकर नोट्स वापस लाएँ',
  stExportSec: 'एक्सपोर्ट', stTxtHint: 'चालू नोटबुक को सादे टेक्स्ट में सेव करें',
  stCsvHint: 'स्प्रेडशीट / Excel के लिए टेबल फ़ॉर्मेट', stPrintHint: 'प्रिंट करें या PDF बनाएँ',
  stSecuritySec: 'सुरक्षा और ऐप', stPinOn: 'चालू', stPinOff: 'बंद',
  stPinHint: 'ऐप खोलने पर 4–8 अंकों का स्क्रीन लॉक', stUpdateHint: 'नया वर्ज़न जाँचें और इंस्टॉल करें',
  stDangerSec: 'सावधानी क्षेत्र', stEraseHint: '4-लेयर सुरक्षा जाँच के साथ पूरा डेटा साफ़ करें',
  colorAllShort: 'सभी'
});
Object.assign(STRINGS.en, {
  stBackupSec: 'Backup & Restore', stBackupHint: 'Save a complete JSON copy of all notes & notebooks',
  stRestoreHint: 'Pick a backup file to restore your notes',
  stExportSec: 'Export', stTxtHint: 'Save current notebook as plain text',
  stCsvHint: 'Spreadsheet table format for Excel / Sheets', stPrintHint: 'Print or save as PDF',
  stSecuritySec: 'Security & App', stPinOn: 'On', stPinOff: 'Off',
  stPinHint: '4–8 digit screen lock when opening the app', stUpdateHint: 'Check for and install the latest version',
  stDangerSec: 'Danger Zone', stEraseHint: 'Permanently wipe all data with 4-layer protection',
  colorAllShort: 'All'
});

Object.assign(STRINGS.hi, {
  uptoShort: 'तक', dayShort: 'दिन', monthShort: 'महीना', rangeShort: 'रेंज',
  resultOne: 'कड़ी मिली'
});
Object.assign(STRINGS.en, {
  uptoShort: 'Up to', dayShort: 'Day', monthShort: 'Month', rangeShort: 'Range',
  resultOne: 'entry found'
});

Object.assign(STRINGS.hi, {
  copy: 'Copy करें', copyAll: 'पूरा नोट copy करें', copyPart: 'यह हिस्सा copy करें',
  noteCopied: 'पूरा नोट copy हो गया', partCopied: 'हिस्सा copy हो गया',
  copiedCount: 'नोट copy हो गए', copyFail: 'Copy नहीं हो सका',
  selectedCount: 'चुने गए', selectAll: 'सभी चुनें', deselectAll: 'सभी हटाएँ',
  cancelSelect: 'चयन रद्द करें',
  confirmDelMulti: 'चुनी हुई कड़ियाँ Trash में जाएँगी। जारी रखें?',
  confirmDelNbMulti: 'चुनी हुई नोटबुक हटेंगी और उनकी कड़ियाँ Trash में जाएँगी (मुख्य नोटबुक सुरक्षित रहेगी)। जारी रखें?',
  lockedMany: 'Lock की गईं', unlockedMany: 'Unlock की गईं',
  partLabel: 'हिस्सा'
});
Object.assign(STRINGS.en, {
  copy: 'Copy', copyAll: 'Copy whole note', copyPart: 'Copy this part',
  noteCopied: 'Note copied', partCopied: 'Part copied',
  copiedCount: 'notes copied', copyFail: 'Could not copy',
  selectedCount: 'selected', selectAll: 'Select all', deselectAll: 'Deselect all',
  cancelSelect: 'Cancel selection',
  confirmDelMulti: 'Selected entries will move to Trash. Continue?',
  confirmDelNbMulti: 'Selected notebooks will be removed and their entries moved to Trash (main notebook stays safe). Continue?',
  lockedMany: 'Locked', unlockedMany: 'Unlocked',
  partLabel: 'Part'
});

Object.assign(STRINGS.hi, { allShort: 'All' });
Object.assign(STRINGS.en, { allShort: 'All' });
