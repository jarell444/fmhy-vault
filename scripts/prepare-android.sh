#!/usr/bin/env bash
# Run from the project root after Capacitor generates the Android project.
set -euo pipefail
app=android/app
res=$app/src/main/res
version=$(node -p 'require("./package.json").version')
sed -Ei "s/versionCode [0-9]+/versionCode 20000/; s/versionName \"[^\"]+\"/versionName \"$version\"/" "$app/build.gradle"
sed -i 's/#FFFFFF/#000000/g' "$res/values/ic_launcher_background.xml"
sed -i '/<style name="AppTheme.NoActionBarLaunch"/,/<\/style>/c\
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">\
        <item name="windowSplashScreenBackground">@android:color/black</item>\
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>\
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>\
    </style>' "$res/values/styles.xml"
sed -i 's|<item name="android:background">@null</item>|<item name="android:windowBackground">@android:color/black</item>|' "$res/values/styles.xml"
for spec in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  dir=$res/mipmap-${spec%:*}
  size=${spec#*:}
  convert assets/icon.png -resize "${size}x${size}" "$dir/ic_launcher.png"
  cp "$dir/ic_launcher.png" "$dir/ic_launcher_round.png"
  # Leave room for the adaptive launcher and Android 12 splash masks.
  convert assets/icon.png -resize "$((size * 3 / 2))" -gravity center -background black \
    -extent "$((size * 9 / 4))x$((size * 9 / 4))" "$dir/ic_launcher_foreground.png"
done
