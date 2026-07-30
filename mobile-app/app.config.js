module.exports = {
  expo: {
    name: "wallmapu",
    slug: "wallmapu",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/wallmapu-logo.png",
    userInterfaceStyle: "light",
    splash: {
      image: "./assets/images/wallmapu-logo.png",
      backgroundColor: "#FFFFFF",
      resizeMode: "contain"
    },
    assetBundlePatterns: [
      "**/*"
    ],
    extra: {
      eas: {
        projectId: "e8cf3ac9-2a07-484d-9124-9a67d0aa3801"
      }
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.wallmapu.app",
      config: {
        googleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
      },
      infoPlist: {
        NSLocationWhenInUseUsageDescription: "wallmapu necesita acceso a tu ubicación para mostrarte tiendas cercanas",
        NSLocationAlwaysAndWhenInUseUsageDescription: "wallmapu necesita acceso a tu ubicación para mostrarte tiendas cercanas",
        LSApplicationQueriesSchemes: [
          "whatsapp"
        ]
      }
    },
    android: {
      package: "com.wallmapu.app",
      versionCode: 1,
      adaptiveIcon: {
        foregroundImage: "./assets/images/wallmapu-logo.png",
        backgroundColor: "#FFFFFF"
      },
      config: {
        googleMaps: {
          apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
        }
      },
      permissions: [
        "android.permission.ACCESS_FINE_LOCATION",
        "android.permission.ACCESS_COARSE_LOCATION"
      ]
    },
    web: {
      bundler: "metro",
      favicon: "./assets/images/wallmapu-logo.png"
    },
    plugins: [
      [
        "expo-location",
        {
          locationAlwaysAndWhenInUsePermission: "wallmapu necesita acceso a tu ubicación para mostrarte tiendas cercanas"
        }
      ],
      "expo-web-browser",
      [
        "expo-notifications",
        {
          icon: "./assets/images/wallmapu-logo.png",
          color: "#667eea"
        }
      ],
      [
        "@react-native-google-signin/google-signin",
        {
          iosUrlScheme: "com.googleusercontent.apps.855339673822-bct96b5jvi1tiau9t71rghckmo382sgb"
        }
      ]
    ],
    owner: "whapy",
    scheme: "wallmapu"
  }
};
