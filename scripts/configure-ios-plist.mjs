import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const plistPath = path.resolve('ios/App/App/Info.plist');
if (!existsSync(plistPath)) {
  throw new Error('Generated iOS Info.plist not found. Run "npx cap add ios" first.');
}

function run(command) {
  const result = spawnSync('/usr/libexec/PlistBuddy', ['-c', command, plistPath], { encoding: 'utf8' });
  if (result.error) throw result.error;
  return result;
}

function setString(key, value) {
  const escaped = value.replaceAll('"', '\\"');
  let result = run(`Set :${key} "${escaped}"`);
  if (result.status !== 0) result = run(`Add :${key} string "${escaped}"`);
  if (result.status !== 0) throw new Error(result.stderr || `Could not set ${key}`);
}

function setArray(key, values) {
  run(`Delete :${key}`);
  let result = run(`Add :${key} array`);
  if (result.status !== 0) throw new Error(result.stderr || `Could not create ${key}`);
  values.forEach((value, index) => {
    result = run(`Add :${key}:${index} string ${value}`);
    if (result.status !== 0) throw new Error(result.stderr || `Could not set ${key}[${index}]`);
  });
}

setString('NSCameraUsageDescription', 'Afterframe uses the camera to record your face alongside your template.');
setString('NSMicrophoneUsageDescription', 'Afterframe uses the microphone to record audio with your video.');
setString('NSPhotoLibraryAddUsageDescription', 'Afterframe saves finished recordings to your photo library.');
setArray('UISupportedInterfaceOrientations', ['UIInterfaceOrientationPortrait']);
setArray('UISupportedInterfaceOrientations~ipad', ['UIInterfaceOrientationPortrait']);
let fullScreen = run('Set :UIRequiresFullScreen true');
if (fullScreen.status !== 0) fullScreen = run('Add :UIRequiresFullScreen bool true');
if (fullScreen.status !== 0) throw new Error(fullScreen.stderr || 'Could not require full screen.');
console.log('Applied Afterframe privacy and portrait settings to Info.plist.');
