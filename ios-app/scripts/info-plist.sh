#!/bin/bash
# Permission texts and app settings in Info.plist (run from ios-app/)
set -e
P=ios/App/App/Info.plist
pb(){ /usr/libexec/PlistBuddy -c "Delete :$1" "$P" 2>/dev/null || true; /usr/libexec/PlistBuddy -c "Add :$1 $2 $3" "$P"; }
pb CFBundleDisplayName string "Penwise"
pb NSCameraUsageDescription string "Penwise uses the camera to scan documents, receipts and business cards."
pb NSMicrophoneUsageDescription string "Penwise uses the microphone when you speak a bookkeeping entry or command."
pb NSSpeechRecognitionUsageDescription string "Penwise turns what you say into text so it can add your bookkeeping entries."
pb NSPhotoLibraryUsageDescription string "Penwise opens the photos you choose so you can turn them into PDFs or read them."
pb NSPhotoLibraryAddUsageDescription string "Penwise saves images you export to your photo library."
pb ITSAppUsesNonExemptEncryption bool false
pb UIStatusBarStyle string "UIStatusBarStyleLightContent"
pb UIRequiresFullScreen bool false
echo "Info.plist updated"
