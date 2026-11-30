import ExpoModulesCore
import Foundation

/// Reports iOS Low Power Mode to JavaScript.
///
/// - `isLowPowerModeEnabled()` reads the current state synchronously.
/// - `onChange` fires whenever the user turns Low Power Mode on or off.
///
/// Listening only starts when JS subscribes (OnStartObserving) and stops when
/// the last JS listener goes away (OnStopObserving), so the module costs nothing
/// while unused.
public class PowerModeModule: Module {
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    // The name JavaScript uses: requireOptionalNativeModule('PowerMode').
    Name("PowerMode")

    Events("onChange")

    Function("isLowPowerModeEnabled") { () -> Bool in
      ProcessInfo.processInfo.isLowPowerModeEnabled
    }

    OnStartObserving("onChange") {
      // iOS posts this notification on an arbitrary thread; sendEvent is thread-safe.
      self.observer = NotificationCenter.default.addObserver(
        forName: .NSProcessInfoPowerStateDidChange,
        object: nil,
        queue: nil
      ) { [weak self] _ in
        self?.sendEvent("onChange", [
          "isLowPowerModeEnabled": ProcessInfo.processInfo.isLowPowerModeEnabled
        ])
      }
    }

    OnStopObserving("onChange") {
      if let observer = self.observer {
        NotificationCenter.default.removeObserver(observer)
        self.observer = nil
      }
    }
  }
}
