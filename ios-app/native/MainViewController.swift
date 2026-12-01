// Registers Penwise's own native plugin with Capacitor (local plugins are not found automatically).
import UIKit
import Capacitor

class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(PenwiseIAPPlugin())
    }
}
