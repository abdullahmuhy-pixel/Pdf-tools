// Penwise in-app purchases for iPhone and iPad (StoreKit 2).
// JavaScript: Capacitor.Plugins.PenwiseIAP — wrapped as window.PenwiseIAP in penwise.js.
//   products({ids})            → { prices: { productId: "R 69,99" } }   (local price strings from the App Store)
//   purchase({id, appAccountToken}) → { transactionId, originalTransactionId, productId }
//   restore()                  → { transactions: [ { transactionId, originalTransactionId, productId } ] }
//   manage()                   → opens Apple's Manage Subscriptions sheet
// The server (penwise-billing → apple_verify) checks every transaction with Apple before switching a plan on.
import Foundation
import UIKit
import Capacitor
import StoreKit

@objc(PenwiseIAPPlugin)
public class PenwiseIAPPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PenwiseIAPPlugin"
    public let jsName = "PenwiseIAP"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "manage", returnType: CAPPluginReturnPromise),
    ]
    private var updatesTask: Task<Void, Never>?

    override public func load() {
        // Renewals and purchases approved later (e.g. Ask to Buy) arrive here; finish them so StoreKit stops resending.
        updatesTask = Task.detached {
            for await result in Transaction.updates {
                if case .verified(let transaction) = result { await transaction.finish() }
            }
        }
    }

    private func describe(_ t: Transaction) -> JSObject {
        return [
            "transactionId": String(t.id),
            "originalTransactionId": String(t.originalID),
            "productId": t.productID,
        ]
    }

    @objc func products(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let list = try await Product.products(for: ids)
                var prices = JSObject()
                for p in list { prices[p.id] = p.displayPrice }
                call.resolve(["prices": prices])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { call.reject("Missing product id"); return }
        let account = call.getString("appAccountToken").flatMap { UUID(uuidString: $0) }
        Task {
            do {
                guard let product = try await Product.products(for: [id]).first else {
                    call.reject("This plan is not available in your country yet.")
                    return
                }
                var options: Set<Product.PurchaseOption> = []
                if let account = account { options.insert(.appAccountToken(account)) }
                let result = try await product.purchase(options: options)
                switch result {
                case .success(let verification):
                    guard case .verified(let transaction) = verification else {
                        call.reject("Apple could not verify this purchase.")
                        return
                    }
                    await transaction.finish()
                    call.resolve(self.describe(transaction))
                case .userCancelled:
                    call.reject("Purchase cancelled", "CANCELLED")
                case .pending:
                    call.reject("Your purchase is waiting for approval. Your plan switches on once it is approved.", "PENDING")
                @unknown default:
                    call.reject("The purchase did not complete.")
                }
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            try? await AppStore.sync()
            var list = JSArray()
            for await result in Transaction.currentEntitlements {
                if case .verified(let transaction) = result { list.append(self.describe(transaction)) }
            }
            call.resolve(["transactions": list])
        }
    }

    @objc func manage(_ call: CAPPluginCall) {
        Task { @MainActor in
            if let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first {
                try? await AppStore.showManageSubscriptions(in: scene)
            } else if let url = URL(string: "https://apps.apple.com/account/subscriptions") {
                await UIApplication.shared.open(url)
            }
            call.resolve()
        }
    }
}
