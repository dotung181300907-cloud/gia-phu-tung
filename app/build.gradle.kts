plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.phutung.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.phutung.app"
        minSdk = 24
        targetSdk = 34
        versionCode = 2
        versionName = "1.1"
    }

    signingConfigs {
        create("fixed") {
            val ks = file("phutung-keystore.p12")
            if (ks.exists()) {
                storeFile = ks
                storeType = "PKCS12"
                storePassword = System.getenv("KEYSTORE_PASS") ?: "phutung2026"
                keyAlias = "phutung"
                keyPassword = System.getenv("KEYSTORE_PASS") ?: "phutung2026"
            }
        }
    }

    buildTypes {
        debug {
            val ks = file("phutung-keystore.p12")
            if (ks.exists()) {
                signingConfig = signingConfigs.getByName("fixed")
            }
        }
        release {
            isMinifyEnabled = false
            val ks = file("phutung-keystore.p12")
            if (ks.exists()) {
                signingConfig = signingConfigs.getByName("fixed")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.11.0")
}
