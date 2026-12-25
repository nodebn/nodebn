import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How NodeBN collects, uses and protects the information of sellers and shoppers.",
};

const EMAIL = "nodebrunei@gmail.com";

const sections: LegalSection[] = [
  {
    id: "introduction",
    title: "Introduction",
    body: (
      <>
        <p>
          NodeBN (&ldquo;we&rdquo;, &ldquo;us&rdquo; or &ldquo;our&rdquo;) is committed to protecting your privacy and keeping your personal information secure.
          This Privacy Policy explains how we collect, use, share and protect information when you use our WhatsApp-based e-commerce platform,
          whether you sell on NodeBN (a &ldquo;merchant&rdquo;) or buy from a NodeBN store (a &ldquo;customer&rdquo;).
        </p>
        <p>
          By using NodeBN, you agree to the collection and use of information as described in this policy. We will not use or share your information
          except as described here.
        </p>
      </>
    ),
  },
  {
    id: "collect",
    title: "Information we collect",
    body: (
      <>
        <h3>From merchants</h3>
        <ul>
          <li><b>Account:</b> email address, password (stored securely, never readable by us) and WhatsApp number.</li>
          <li><b>Store:</b> store name, description, logo, cover photo, products, prices, delivery options, and the bank account details you choose to show at checkout.</li>
          <li><b>Plan:</b> your plan, its dates and payment reference. Payment receipts you send us on WhatsApp are kept with your support messages.</li>
        </ul>
        <h3>From customers</h3>
        <ul>
          <li><b>Order:</b> your name, WhatsApp number, delivery address or pickup choice, chosen date, notes, items and total.</li>
          <li>
            <b>Payment:</b> only the payment method you choose. We do not collect card numbers or bank login details; you pay the merchant directly.
          </li>
        </ul>
        <h3>Collected automatically</h3>
        <ul>
          <li><b>Device:</b> browser type, operating system and IP address, used for security and to keep the site working.</li>
          <li><b>Usage:</b> pages visited and where visitors came from, counted without cookies and without identifying you.</li>
          <li><b>Location:</b> general location (country) from your IP address, not precise GPS.</li>
        </ul>
        <h3>Messages to us</h3>
        <p>
          If you contact NodeBN support by email or WhatsApp, we keep that conversation to help you. Order messages that you send to a merchant on
          WhatsApp go through WhatsApp, not through NodeBN, and we cannot read them.
        </p>
      </>
    ),
  },
  {
    id: "use",
    title: "How we use your information",
    body: (
      <>
        <ul>
          <li><b>Running the service:</b> creating stores, placing orders, sending order details to the merchant, and showing the merchant&apos;s payment details at checkout.</li>
          <li><b>Notifications:</b> new-order alerts to merchants, and order updates to customers who turn them on.</li>
          <li><b>Account emails:</b> verifying your email, password resets, and messages about your plan.</li>
          <li><b>Support:</b> answering your questions and helping resolve disputes.</li>
          <li><b>Improving NodeBN:</b> understanding which pages are used, to make the platform better.</li>
          <li><b>Safety and the law:</b> preventing fraud and abuse, enforcing our <Link href="/legal/terms-of-service">Terms of Service</Link> and meeting legal obligations.</li>
          <li><b>Marketing:</b> only with your consent, and you can opt out at any time.</li>
        </ul>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Sharing your information",
    body: (
      <>
        <p>We do not sell or trade your personal information. We share it only as follows:</p>
        <ul>
          <li>
            <b>With the merchant you order from:</b> your order details, name, WhatsApp number and delivery details, so they can confirm payment and
            fulfil your order.
          </li>
          <li>
            <b>Public store information:</b> a merchant&apos;s store name, logo, products, prices, delivery options and the payment details shown at
            checkout are public. Stores may be listed on Discover and the NodeBN homepage unless the merchant turns off &ldquo;Show in Discover&rdquo;.
          </li>
          <li>
            <b>Service providers</b> who help us run NodeBN: Supabase (database and file storage), Vercel (website hosting and visitor counts) and
            Resend (sending emails). They may only use your information to provide their service to us.
          </li>
          <li><b>Legal reasons:</b> when required by law, or to protect the safety of NodeBN and its users.</li>
          <li><b>Business transfer:</b> if NodeBN is merged, acquired or sold.</li>
          <li><b>With your consent:</b> for any other purpose you agree to.</li>
        </ul>
      </>
    ),
  },
  {
    id: "security",
    title: "Data security",
    body: (
      <ul>
        <li>All connections to NodeBN are encrypted (HTTPS).</li>
        <li>Stored data is encrypted by our database provider.</li>
        <li>Passwords are stored as secure hashes, and must be at least 8 characters.</li>
        <li>Access rules make sure each merchant can only see and change their own store and orders.</li>
        <li>We keep the platform and its software up to date.</li>
      </ul>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>You can ask us to:</p>
        <ul>
          <li>give you access to, or a copy of, your personal data;</li>
          <li>correct information that is wrong;</li>
          <li>delete your account and data (subject to the retention periods below);</li>
          <li>stop marketing messages, or withdraw consent you gave earlier.</li>
        </ul>
        <p>
          Merchants can update most of their information themselves in the dashboard. Customers can turn order updates off in their browser.
          To make any request, email <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. We will respond within 30 days.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and similar storage",
    body: (
      <>
        <p>NodeBN uses only what it needs to work:</p>
        <ul>
          <li><b>Sign-in:</b> a cookie that keeps merchants signed in to their dashboard.</li>
          <li>
            <b>On your device:</b> your cart, the name and number you entered at checkout (so you don&apos;t have to type them again), your language
            choice and similar settings are saved in your own browser.
          </li>
          <li><b>Visitor counts:</b> counted without cookies.</li>
        </ul>
        <p>We do not use advertising or tracking cookies. You can clear cookies and saved data at any time in your browser settings.</p>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep information",
    body: (
      <ul>
        <li><b>Account data:</b> while the account is active, and for 7 years after it is closed, for tax and compliance purposes.</li>
        <li><b>Order records:</b> 7 years, to meet financial rules and resolve disputes.</li>
        <li><b>Support conversations:</b> 2 years.</li>
        <li><b>Visitor statistics:</b> kept only as combined, anonymous figures.</li>
      </ul>
    ),
  },
  {
    id: "transfers",
    title: "Data stored outside Brunei",
    body: (
      <>
        <p>Our service providers may store and process information in countries other than Brunei. When this happens, we:</p>
        <ul>
          <li>follow Brunei&apos;s personal data protection laws;</li>
          <li>use providers that are bound to protect the data and use it only for our service;</li>
          <li>keep information encrypted when it is sent.</li>
        </ul>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        Merchant accounts are for people aged 18 and over. We do not knowingly collect personal information from children under 18. If we learn that
        we have, we will delete it promptly.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <>
        <p>We may update this Privacy Policy from time to time. When we do, we will:</p>
        <ul>
          <li>post the new policy on this page with a new &ldquo;Last updated&rdquo; date;</li>
          <li>email merchants about important changes;</li>
          <li>show a notice on NodeBN.</li>
        </ul>
        <p>Continuing to use NodeBN after a change means you accept the updated policy.</p>
      </>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    body: (
      <p>
        For privacy questions or concerns, or to use any of your rights, email <a href={`mailto:${EMAIL}`}>{EMAIL}</a>. We reply to privacy concerns
        within 48 hours.
      </p>
    ),
  },
];

export default function PrivacyPolicy() {
  return (
    <LegalPage
      current="privacy"
      title="Privacy Policy"
      intro="What information NodeBN collects from sellers and shoppers, why, who it's shared with, and your choices."
      updated="25 December 2026"
      sections={sections}
    />
  );
}
