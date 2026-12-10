# Dark Create Android ProGuard Rules
-keepattributes *Annotation*,InnerClasses,Signature
-keepclassmembers class com.darkcreate.studio.MainActivity$DarkCreateAndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
