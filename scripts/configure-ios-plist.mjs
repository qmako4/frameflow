import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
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

const appDelegatePath = path.resolve('ios/App/App/AppDelegate.swift');
if (!existsSync(appDelegatePath)) {
  throw new Error('Generated AppDelegate.swift not found.');
}
let appDelegate = await readFile(appDelegatePath, 'utf8');
if (!appDelegate.includes('import AVFoundation')) {
  appDelegate = appDelegate.replace(/^(import [^\\n]+)$/m, '$1\\nimport AVFoundation');
}
if (!appDelegate.includes('Afterframe audio session')) {
  const methodName = 'didFinishLaunchingWithOptions';
  const methodIndex = appDelegate.indexOf(methodName);
  const openBrace = methodIndex < 0 ? -1 : appDelegate.indexOf('{', methodIndex);
  if (openBrace < 0) throw new Error('Could not find AppDelegate launch method.');
  const setup = `
        // Afterframe audio session
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playAndRecord, mode: .videoRecording, options: [.defaultToSpeaker])
        try? session.setActive(true)
`;
  appDelegate = appDelegate.slice(0, openBrace + 1) + setup + appDelegate.slice(openBrace + 1);
  await writeFile(appDelegatePath, appDelegate, 'utf8');
}
console.log('Configured the iOS recording audio session.');
