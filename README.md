# VM Timeline Notes (version 1.0)
कोई build step नहीं। चलाएँ: `python3 -m http.server 8080` फिर http://localhost:8080
Test: `npm test`

## कहाँ क्या बदलें
- formatting button: `js/features/editor/formats.js` (और i18n में नाम)
- रंग, font, spacing: `css/tokens.css`
- settings: `js/config.js`
- भाषा का text: `js/i18n/index.js`
- नया button: HTML में `data-action`, फिर `register()`
- logic: `js/domain/` · storage: `js/data/` · screen: `js/features/`

Debug: browser console में errors देखें। नई file जोड़ें तो `sw.js` की FILES सूची में भी जोड़ें।
Data इसी phone के browser में रहता है; browser data मिटाने पर notes मिट जाएँगे (☰ → Settings → Backup)।

## APK
`main` पर push होते ही GitHub Actions APK बनाता है। Actions → Build APK → artifact `vm-timeline-notes-apk`।
स्थायी signing के लिए secret `DEBUG_KEYSTORE` (base64) एक बार सेट करें।
