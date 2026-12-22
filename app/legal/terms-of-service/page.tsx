import Link from "next/link";
import { ArrowLeft, FileText, Shield, CreditCard, Users, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex justify-center mb-6">
            <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full">
              <FileText className="h-8 w-8 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
            Terms of Service
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-300 mb-2">
            NodeBN E-Commerce Platform
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Effective Date: December 23, 2026 • Last Updated: December 23, 2026
          </p>
        </div>

        {/* Navigation */}
        <div className="mb-8">
          <Button variant="outline" size="sm" className="mb-4" asChild>
            <Link href="/" className="flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
          </Button>
        </div>

        {/* Content */}
        <div className="space-y-8">
          {/* Introduction */}
          <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-8">
            <div className="flex items-center gap-3 mb-6">
              <Shield className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">1. Introduction</h2>
            </div>
            <div className="space-y-4 text-slate-700 dark:text-slate-300 leading-relaxed">
              <p>
                Welcome to NodeBN ("we," "us," or "our"), a comprehensive WhatsApp-based e-commerce platform that enables businesses to create online stores with seamless ordering capabilities. By accessing or using NodeBN's services ("Services"), you ("Merchant," "you," or "your") agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, please discontinue use of our Services immediately.
              </p>
              <p>
                NodeBN provides a technology platform that connects merchants with customers through WhatsApp messaging, enabling streamlined order processing and payment collection. Our platform serves as an intermediary between merchants, customers, and authorized payment processors, facilitating secure transactions while maintaining compliance with applicable laws and regulations.
              </p>
            </div>
          </section>

          {/* Definitions */}
          <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-8">
            <div className="flex items-center gap-3 mb-6">
              <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">2. Definitions</h2>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                  <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Platform Terms</h3>
                  <dl className="space-y-2 text-sm">
                    <div>
                      <dt className="font-medium text-slate-700 dark:text-slate-300">Merchant</dt>
                      <dd className="text-slate-600 dark:text-slate-400">Individual or business entity operating a store on NodeBN</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-700 dark:text-slate-300">Store</dt>
                      <dd className="text-slate-600 dark:text-slate-400">Online shop created by a Merchant on the NodeBN platform</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-700 dark:text-slate-300">Customer</dt>
                      <dd className="text-slate-600 dark:text-slate-400">Individual purchasing products through a Merchant's Store</dd>
                    </div>
                  </dl>
                </div>
              </div>
              <div className="space-y-4">
                <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                  <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Payment Terms</h3>
                  <dl className="space-y-2 text-sm">
                    <div>
                      <dt className="font-medium text-slate-700 dark:text-slate-300">Order</dt>
                      <dd className="text-slate-600 dark:text-slate-400">Purchase request placed by a Customer</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-700 dark:text-slate-300">Payment Method</dt>
                      <dd className="text-slate-600 dark:text-slate-400">Bank transfer or cash upon delivery, paid directly by the Customer to the Merchant</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-700 dark:text-slate-300">Subscription Fee</dt>
                      <dd className="text-slate-600 dark:text-slate-400">Fee paid by a Merchant for a paid NodeBN plan</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
            <div className="mt-6 bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
              <h3 className="font-semibold text-slate-900 dark:text-white mb-2">Additional Terms</h3>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="font-medium text-slate-700 dark:text-slate-300">Business Day</dt>
                  <dd className="text-slate-600 dark:text-slate-400">Monday through Friday, excluding Brunei public holidays</dd>
                </div>
              </dl>
            </div>
          </section>

          {/* Services */}
          <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <span className="text-green-600 dark:text-green-400 font-bold text-lg">N</span>
              </div>
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">3. Services Provided</h2>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <span className="w-8 h-8 bg-blue-500 text-white text-sm font-bold rounded-full flex items-center justify-center flex-shrink-0">1</span>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">Store Management</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300">Tools to create and customize one online store per Merchant: products, categories, stock levels, services, promo codes and payment methods, within the limits of the Merchant&apos;s plan</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <span className="w-8 h-8 bg-green-500 text-white text-sm font-bold rounded-full flex items-center justify-center flex-shrink-0">2</span>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">Order Processing</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300">An order dashboard for Merchants, with orders sent to the Merchant on WhatsApp, and new-order notifications on the Merchant&apos;s phone on paid plans</p>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                  <span className="w-8 h-8 bg-purple-500 text-white text-sm font-bold rounded-full flex items-center justify-center flex-shrink-0">3</span>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">Payment Integration</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300">Bank transfer and cash upon delivery options, paid directly to the Merchant</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                  <span className="w-8 h-8 bg-orange-500 text-white text-sm font-bold rounded-full flex items-center justify-center flex-shrink-0">4</span>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white">Plans & Support</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300">A Free plan and the paid Pro and Business plans, with higher limits, new-order phone alerts, a sales summary and no NodeBN branding, as shown on the plan page. Support by WhatsApp and email, with priority support on the Business plan</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Merchant Requirements */}
          <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-8">
            <div className="flex items-center gap-3 mb-6">
              <Users className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">4. Merchant Eligibility and Registration</h2>
            </div>
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">Eligibility Requirements</h3>
                <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                  <p className="text-slate-700 dark:text-slate-300 mb-3">To register and operate a store on NodeBN, Merchants must:</p>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-indigo-500 rounded-full mt-2 flex-shrink-0"></span>
                      Be at least 18 years of age or a legally recognized business entity
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-indigo-500 rounded-full mt-2 flex-shrink-0"></span>
                      Provide accurate and verifiable business information
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-indigo-500 rounded-full mt-2 flex-shrink-0"></span>
                      Complete email verification during the registration process
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-indigo-500 rounded-full mt-2 flex-shrink-0"></span>
                      Maintain active business operations and valid contact information
                    </li>
                  </ul>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">Compliance Obligations</h3>
                <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-4 border border-yellow-200 dark:border-yellow-800">
                  <p className="text-slate-700 dark:text-slate-300">
                    <strong>Legal Responsibility:</strong> Merchants are solely responsible for ensuring their products, services, and business practices comply with all applicable Brunei laws, regulations, and industry standards. This includes but is not limited to consumer protection laws, product safety standards, and fair trading practices.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Payment Terms */}
          <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-8">
            <div className="flex items-center gap-3 mb-6">
              <CreditCard className="h-6 w-6 text-green-600 dark:text-green-400" />
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">5. Payment Terms</h2>
            </div>

            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">5.1 Supported Payment Methods</h3>
                <p className="text-slate-700 dark:text-slate-300 mb-4">
                  Customers pay Merchants directly. NodeBN does not process, collect, hold or transfer payments for orders. Merchants choose which of the following methods to offer in their Store:
                </p>
                <div className="bg-slate-50 dark:bg-slate-700 rounded-lg p-4">
                  <h4 className="font-semibold text-slate-900 dark:text-white mb-3">Bank Transfer</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                    Direct transfer from the Customer to the Merchant&apos;s own account:
                  </p>
                  <ul className="space-y-2">
                    <li className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></span>
                      <div>
                        <strong>BIBD:</strong> Bank Islam Brunei Darussalam
                      </div>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></span>
                      <div>
                        <strong>BIBD VCARD:</strong> BIBD VCard mobile transfer
                      </div>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></span>
                      <div>
                        <strong>BAIDURI:</strong> Baiduri Bank
                      </div>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></span>
                      <div>
                        <strong>TAIB:</strong> Tabung Amanah Islam Brunei
                      </div>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></span>
                      <div>
                        <strong>STANDARD CHARTERED:</strong> Standard Chartered Brunei
                      </div>
                    </li>
                  </ul>

                  <h4 className="font-semibold text-slate-900 dark:text-white mb-3 mt-6">Cash Upon Delivery</h4>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    The Customer pays the Merchant or the Merchant&apos;s delivery person in cash when the order is delivered. Delivery fees are agreed between the Customer and the Merchant.
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">5.2 Transaction Flow</h3>
                <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-6">
                  <ol className="space-y-3 text-slate-700 dark:text-slate-300">
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-blue-500 text-white text-xs font-bold rounded-full flex items-center justify-center">1</span>
                      Customer places an order through the Merchant&apos;s Store and selects a payment method
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-blue-500 text-white text-xs font-bold rounded-full flex items-center justify-center">2</span>
                      The order details are sent to the Merchant on WhatsApp
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-blue-500 text-white text-xs font-bold rounded-full flex items-center justify-center">3</span>
                      For bank transfer, the Customer transfers the payment to the Merchant&apos;s account and sends the receipt to the Merchant on WhatsApp
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-blue-500 text-white text-xs font-bold rounded-full flex items-center justify-center">4</span>
                      The Merchant confirms payment and fulfils the order
                    </li>
                  </ol>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">5.3 Fees</h3>
                <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1">
                  <li>• NodeBN does not charge a fee on orders or payments between Customers and Merchants</li>
                  <li>• Merchants may pay a Subscription Fee for a paid NodeBN plan, as shown on the plan page at the time of purchase</li>
                  <li>• Each plan&apos;s limits (products, categories, services, promo codes and payment methods) and features are those shown on the plan page at the time of purchase. Every plan includes one store</li>
                  <li>• On paid plans, &ldquo;Powered by NodeBN&rdquo; is not shown on the Merchant&apos;s store or in WhatsApp order messages</li>
                  <li>• Paid plans are paid monthly or yearly by bank transfer, and are activated after NodeBN confirms the Merchant&apos;s payment</li>
                  <li>• New Merchants may receive a free trial of a paid plan for the period shown at sign-up. No payment is taken for a trial, and it ends by itself</li>
                  <li>• If a paid plan or trial ends and is not renewed, the store moves to the Free plan. The store stays online and Customers can still place orders, but the Merchant can&apos;t add more items than the Free plan allows until they remove some or upgrade</li>
                  <li>• Any bank charges for a transfer are set by the bank and are not collected by NodeBN</li>
                </ul>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">5.4 Payment Disputes</h3>
                <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-4 border border-yellow-200 dark:border-yellow-800">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
                    <div className="text-sm text-slate-700 dark:text-slate-300">
                      <p className="mb-2"><strong>Merchant Responsibility:</strong> Merchants are responsible for confirming that payment has been received before fulfilling an order, and for handling refunds to their Customers.</p>
                      <p><strong>NodeBN&apos;s Role:</strong> Because NodeBN does not hold order payments, it cannot reverse or refund them. NodeBN may help Customers and Merchants communicate to resolve a dispute.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-3">5.5 Payment Security</h3>
                <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1">
                  <li>• NodeBN does not collect or store card details or bank login details</li>
                  <li>• Merchant account numbers and account holder names are shown at checkout so Customers can pay; Merchants should only add accounts they are willing to share</li>
                  <li>• Customers should only transfer money to the account shown in the Merchant&apos;s Store</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Merchant Responsibilities */}
          <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-8">
            <div className="flex items-center gap-3 mb-6">
              <Shield className="h-6 w-6 text-slate-600 dark:text-slate-400" />
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">6. Merchant Responsibilities</h2>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                  <h3 className="font-semibold text-green-800 dark:text-green-300 mb-2">Product & Service Obligations</h3>
                  <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1">
                    <li>• Provide accurate product descriptions, pricing, and availability</li>
                    <li>• Maintain truthful advertising and marketing materials</li>
                    <li>• Ensure products meet quality and safety standards</li>
                    <li>• Honor all published pricing and promotional offers</li>
                  </ul>
                </div>
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                  <h3 className="font-semibold text-blue-800 dark:text-blue-300 mb-2">Order Fulfillment</h3>
                  <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1">
                    <li>• Process orders within reasonable timeframes</li>
                    <li>• Provide accurate delivery estimates</li>
                    <li>• Maintain adequate inventory levels</li>
                    <li>• Handle returns and refunds professionally</li>
                  </ul>
                </div>
              </div>
              <div className="space-y-4">
                <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                  <h3 className="font-semibold text-purple-800 dark:text-purple-300 mb-2">Customer Service</h3>
                  <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1">
                    <li>• Respond to customer inquiries within 24 hours</li>
                    <li>• Resolve disputes and complaints promptly</li>
                    <li>• Maintain professional communication standards</li>
                    <li>• Provide order tracking and status updates</li>
                  </ul>
                </div>
                <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
                  <h3 className="font-semibold text-orange-800 dark:text-orange-300 mb-2">Security & Compliance</h3>
                  <ul className="text-sm text-slate-700 dark:text-slate-300 space-y-1">
                    <li>• Maintain secure account access and credentials</li>
                    <li>• Report unauthorized account activity immediately</li>
                    <li>• Comply with Brunei laws and regulations</li>
                    <li>• Protect customer data and privacy</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Prohibited Activities */}
          <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-8">
            <div className="flex items-center gap-3 mb-6">
              <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" />
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">7. Prohibited Activities</h2>
            </div>
            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-6 border border-red-200 dark:border-red-800">
              <p className="text-red-800 dark:text-red-300 mb-4 font-medium">
                The following activities are strictly prohibited on the NodeBN platform:
              </p>
              <div className="grid md:grid-cols-2 gap-4">
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                  <li className="flex items-start gap-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0"></span>
                    Selling illegal, counterfeit, or prohibited items
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0"></span>
                    Misleading customers about product quality or availability
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0"></span>
                    Violating intellectual property rights of others
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0"></span>
                    Using the platform for fraudulent or deceptive activities
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0"></span>
                    Circumventing payment processes or attempting to avoid fees
                  </li>
                </ul>
                <div className="text-sm text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-700 p-4 rounded">
                  <strong>Consequences:</strong> Violation of these prohibitions may result in immediate account suspension, removal of listings, forfeiture of fees, and potential legal action.
                </div>
              </div>
            </div>
          </section>

          {/* Legal Sections */}
          <div className="grid md:grid-cols-2 gap-8">
            {/* Intellectual Property */}
            <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-4">8. Intellectual Property</h2>
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p><strong>NodeBN Rights:</strong> NodeBN retains all intellectual property rights to the platform, including software, logos, trademarks, and proprietary technology.</p>
                <p><strong>Merchant Rights:</strong> Merchants retain ownership of their product images, descriptions, and branding materials.</p>
                <p><strong>License Grant:</strong> By using NodeBN, Merchants grant NodeBN a limited license to display and distribute their content for platform operations.</p>
              </div>
            </section>

            {/* Termination */}
            <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-4">9. Termination</h2>
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p><strong>Merchant Termination:</strong> Merchants may terminate their account with 30 days written notice to NodeBN.</p>
                <p><strong>NodeBN Termination:</strong> NodeBN reserves the right to terminate accounts immediately for Terms violations.</p>
                <p><strong>Settlement:</strong> Upon termination, Merchants must settle all outstanding Subscription Fees and complete or refund any open Customer orders.</p>
              </div>
            </section>

            {/* Liability */}
            <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-4">10. Limitation of Liability</h2>
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p><strong>Scope:</strong> NodeBN's liability is limited to direct damages only, excluding indirect, incidental, or consequential losses.</p>
                <p><strong>Maximum Liability:</strong> Limited to the total Subscription Fees paid by the Merchant in the preceding 3 months.</p>
                <p><strong>Third-Party Actions:</strong> NodeBN is not liable for bank transfer failures or delays, third-party service interruptions, or external factors.</p>
              </div>
            </section>

            {/* Indemnification */}
            <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-4">11. Indemnification</h2>
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p>Merchants agree to indemnify, defend, and hold NodeBN harmless from any claims, damages, or liabilities arising from:</p>
                <ul className="list-disc list-inside space-y-1 mt-2">
                  <li>Product defects or safety issues</li>
                  <li>Customer disputes or legal claims</li>
                  <li>Violation of applicable laws or regulations</li>
                  <li>Misuse of the platform or services</li>
                </ul>
              </div>
            </section>
          </div>

          {/* Privacy & Legal */}
          <div className="grid md:grid-cols-3 gap-6">
            {/* Data Privacy */}
            <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">12. Data Privacy</h2>
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p>• NodeBN complies with Brunei Personal Data Protection Act</p>
                <p>• Customer data used solely for order processing</p>
                <p>• Merchants responsible for their own data practices</p>
              </div>
            </section>

            {/* Dispute Resolution */}
            <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">13. Dispute Resolution</h2>
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p>• Disputes resolved through negotiation first</p>
                <p>• Governing law: Brunei Darussalam</p>
                <p>• Legal actions must be filed within 1 year</p>
              </div>
            </section>

            {/* Amendments */}
            <section className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">14. Amendments</h2>
              <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p>• NodeBN may update Terms with 30 days notice</p>
                <p>• Updates posted on platform and emailed</p>
                <p>• Continued use implies acceptance</p>
              </div>
            </section>
          </div>

          {/* Contact & Agreement */}
          <section className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg shadow-sm border border-blue-200 dark:border-blue-800 p-8">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white mb-6 text-center">15. Contact Information</h2>
            <div className="text-center space-y-4">
              <div className="bg-white dark:bg-slate-700 p-6 rounded-lg max-w-md mx-auto">
                <div className="text-center">
                  <strong className="text-slate-900 dark:text-white text-lg">Email Support</strong>
                  <p className="text-slate-600 dark:text-slate-300 text-xl font-medium mt-2">nodebrunei@gmail.com</p>
                </div>
              </div>

              <div className="mt-8 p-6 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Agreement to Terms</h3>
                <p className="text-slate-700 dark:text-slate-300 mb-4">
                  By accessing or using the NodeBN platform, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service. These terms constitute a legally binding agreement between you and NodeBN.
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  <strong>Last Updated:</strong> December 23, 2026 • <strong>Effective Date:</strong> December 23, 2026
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-16 text-center space-y-4">
          <div className="flex justify-center">
            <Button variant="outline" size="lg" className="px-8" asChild>
              <Link href="/" className="flex items-center gap-2">
                <ArrowLeft className="h-4 w-4" />
                Return to NodeBN
              </Link>
            </Button>
          </div>
          <div className="text-sm text-slate-500 dark:text-slate-400 space-y-1">
            <p>© 2026 NodeBN. All rights reserved.</p>
            <p>
              <Link href="/legal/privacy-policy" className="hover:underline">Privacy Policy</Link> •
              <Link href="/legal/refund-policy" className="hover:underline ml-2">Refund Policy</Link> •
              <Link href="mailto:nodebrunei@gmail.com" className="text-blue-600 hover:underline ml-2">Contact Support</Link>
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}