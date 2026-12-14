/* Run once after `npx cap add android`: locks the app to landscape. */
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
let xml = fs.readFileSync(file, 'utf8');
if (xml.includes('android:screenOrientation')) console.log('Orientation already set.');
else {
  xml = xml.replace('<activity', '<activity\n            android:screenOrientation="sensorLandscape"');
  fs.writeFileSync(file, xml);
  console.log('AndroidManifest.xml now locks landscape.');
}
