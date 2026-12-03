plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "ua.netplayer.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "ua.netplayer.app"
        minSdk = 26
        targetSdk = 34
        versionCode = 2
        versionName = "0.2-E2.1"
    }

    buildTypes {
        getByName("release") { isMinifyEnabled = false }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.8.2")
}
