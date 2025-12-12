interface PrivacyPolicyProps {
  userType: 'customer' | 'vendor';
}

export default function PrivacyPolicy({ userType }: PrivacyPolicyProps) {
  if (userType === 'vendor') {
    return (
      <div className="space-y-4 text-sm leading-relaxed">
        <div>
          <h3 className="text-lg font-semibold">Vendor Privacy Policy – MyPlug Technologies Limited</h3>
          <p><strong>Effective Date:</strong> 7/17/2025</p>
          <p><strong>Version:</strong> 1.0</p>
        </div>

        <p>
          MyPlug Technologies Limited ("MyPlug", "we", "our", "us") is committed to protecting the privacy of vendors ("you", "your") who use our platform. This Privacy Policy explains how we collect, use, and protect Vendor data during the onboarding process and while using the MyPlug platform.
        </p>

        <h4 className="text-base font-semibold mt-4">1. Information We Collect</h4>
        <p>During onboarding and account setup, we may collect:</p>
        <ul className="list-disc ml-6 space-y-1">
          <li>Business registration documents (Certificate of Incorporation/Business Permit)</li>
          <li>Business identifiers (KRA PIN, Tax IDs, registration numbers)</li>
          <li>Owner or representative details (full name, ID/passport, phone, email)</li>
          <li>Business address and operational location</li>
          <li>Payment details (bank/Mpesa numbers, settlement accounts)</li>
          <li>Product and category information (for listings)</li>
        </ul>

        <h4 className="text-base font-semibold mt-4">2. Purpose of Collection</h4>
        <p>We collect Vendor data to:</p>
        <ul className="list-disc ml-6 space-y-1">
          <li>Verify your identity and eligibility as a Vendor</li>
          <li>Comply with tax and regulatory obligations</li>
          <li>Facilitate payments and settlements</li>
          <li>Manage product listings and transactions</li>
          <li>Prevent fraud and misuse of the MyPlug platform</li>
          <li>Provide support and communicate updates</li>
        </ul>

        <h4 className="text-base font-semibold mt-4">3. Data Sharing</h4>
        <p><strong>Internal Use:</strong> Data is accessible only to MyPlug's authorized staff.</p>
        <p><strong>Third-Party Services:</strong> We may share payment details with financial institutions, regulators, or service providers (e.g., payment processors, courier partners).</p>
        <p><strong>Legal Requirements:</strong> We may disclose Vendor data if required by law or regulatory authorities.</p>

        <h4 className="text-base font-semibold mt-4">4. Data Security</h4>
        <p>
          We use encryption, secure servers, and restricted access controls to safeguard Vendor information. However, no system is 100% secure, and Vendors are advised to maintain confidentiality of their login credentials.
        </p>

        <h4 className="text-base font-semibold mt-4">5. Data Retention</h4>
        <p>
          Vendor data will be retained as long as the Vendor maintains an account with MyPlug, or as required by law (e.g., tax records). Upon account termination, MyPlug may retain certain records for compliance.
        </p>

        <h4 className="text-base font-semibold mt-4">6. Vendor Rights</h4>
        <p>Vendors have the right to:</p>
        <ul className="list-disc ml-6 space-y-1">
          <li>Access their stored data</li>
          <li>Request corrections to inaccurate data</li>
          <li>Request deletion of data (subject to regulatory obligations)</li>
          <li>Withdraw consent to non-essential data use</li>
        </ul>

        <h4 className="text-base font-semibold mt-4">7. Contact</h4>
        <p>For privacy inquiries, email: <a href="mailto:support@myplug.co.ke" className="text-blue-600 hover:underline">support@myplug.co.ke</a></p>
      </div>
    );
  }

  // Customer Privacy Policy
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      <div>
        <h3 className="text-lg font-semibold"># MyPlug Privacy Policy</h3>
        <p><strong>Effective Date:</strong> January 1, 2026</p>
        <p><strong>Version:</strong> 1.0</p>
        <p><strong>Last Updated:</strong> December 11, 2025</p>
      </div>

      <p>
        MyPlug Technologies Limited ("MyPlug", "we", "us", or "our") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, share, and protect your personal information when you use the MyPlug AI Shopping Assistant platform via mobile app, web interface, or messaging platforms.
      </p>

      <p>
        By using MyPlug, you consent to the data practices described in this policy. Please read this document carefully alongside our Terms and Conditions.
      </p>

      <h4 className="text-base font-semibold mt-4">1. INFORMATION WE COLLECT</h4>
      
      <h5 className="font-semibold mt-3">1.1 Information You Provide to Us</h5>
      <ul className="list-disc ml-6 space-y-1">
        <li><strong>Account Information:</strong> Name, email address, phone number, date of birth, password, and profile details</li>
        <li><strong>Payment Information:</strong> Mobile money details, card information (processed securely through third-party payment providers), billing addresses</li>
        <li><strong>Transaction Data:</strong> Purchase history, order details, delivery addresses, payment amounts</li>
        <li><strong>Communications:</strong> Messages sent through customer support, chat interactions with our AI assistant, feedback and reviews</li>
        <li><strong>Preferences:</strong> Shopping preferences, saved items, wishlists, notification settings</li>
      </ul>

      <h5 className="font-semibold mt-3">1.2 Information We Collect Automatically</h5>
      <ul className="list-disc ml-6 space-y-1">
        <li><strong>Device Information:</strong> Device type, operating system, unique device identifiers, mobile network information</li>
        <li><strong>Usage Data:</strong> Pages viewed, products browsed, search queries, time spent on platform, click patterns, feature usage</li>
        <li><strong>Location Data:</strong> IP address, general geographic location (with your permission, precise location for delivery services)</li>
        <li><strong>Cookies and Tracking:</strong> We use cookies, pixels, and similar technologies to enhance user experience and analyze platform performance</li>
      </ul>

      <h5 className="font-semibold mt-3">1.3 Information from Third Parties</h5>
      <ul className="list-disc ml-6 space-y-1">
        <li><strong>Vendors:</strong> Product availability, pricing updates, order fulfillment status</li>
        <li><strong>Payment Processors:</strong> Transaction confirmation and payment status</li>
        <li><strong>Social Media:</strong> If you choose to connect social accounts, we may receive profile information</li>
        <li><strong>Marketing Partners:</strong> Aggregated data about promotional campaign performance</li>
      </ul>

      <h4 className="text-base font-semibold mt-4">2. HOW WE USE YOUR INFORMATION</h4>
      
      <h5 className="font-semibold mt-3">2.1 To Provide and Improve Services</h5>
      <ul className="list-disc ml-6 space-y-1">
        <li>Process your orders and facilitate transactions with vendors</li>
        <li>Deliver personalized product recommendations using AI algorithms</li>
        <li>Compare prices, styles, and features across multiple vendors</li>
        <li>Manage your account, wishlists, and saved preferences</li>
        <li>Provide customer support and respond to inquiries</li>
        <li>Send order confirmations, shipping updates, and delivery notifications</li>
      </ul>

      <h5 className="font-semibold mt-3">2.2 For Platform Enhancement</h5>
      <ul className="list-disc ml-6 space-y-1">
        <li>Analyze usage patterns to improve platform functionality</li>
        <li>Train and refine our AI recommendation systems</li>
        <li>Conduct research and development for new features</li>
        <li>Perform quality assurance and troubleshooting</li>
        <li>Generate anonymized analytics and insights</li>
      </ul>

      <h5 className="font-semibold mt-3">2.3 For Marketing and Communication</h5>
      <ul className="list-disc ml-6 space-y-1">
        <li>Send promotional offers, deals, and personalized recommendations</li>
        <li>Deliver newsletters and product announcements</li>
        <li>Share referral program details and rewards</li>
        <li>Conduct surveys and gather feedback</li>
        <li>Notify you of platform updates and new features</li>
      </ul>

      <h5 className="font-semibold mt-3">2.4 For Security and Legal Compliance</h5>
      <ul className="list-disc ml-6 space-y-1">
        <li>Detect and prevent fraud, abuse, and security threats</li>
        <li>Enforce our Terms and Conditions</li>
        <li>Comply with legal obligations and regulatory requirements</li>
        <li>Protect the rights and safety of MyPlug, users, and vendors</li>
        <li>Resolve disputes and investigate complaints</li>
      </ul>

      <h4 className="text-base font-semibold mt-4">3. HOW WE SHARE YOUR INFORMATION</h4>
      
      <h5 className="font-semibold mt-3">3.1 With Vendors</h5>
      <p>
        We share necessary information with vendors to fulfill your orders, including your name, delivery address, contact details, and order specifics. Vendors are contractually required to protect your information.
      </p>

      <h5 className="font-semibold mt-3">3.2 With Service Providers</h5>
      <p>We work with trusted third-party service providers who assist us with:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li>Payment processing (mobile money providers, payment gateways)</li>
        <li>Delivery and logistics services</li>
        <li>Cloud hosting and data storage</li>
        <li>Analytics and performance monitoring</li>
        <li>Customer support tools</li>
        <li>Marketing and communication platforms</li>
      </ul>

      <h5 className="font-semibold mt-3">3.3 For Legal Reasons</h5>
      <p>We may disclose your information when required by law, legal process, or government request, or when necessary to:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li>Comply with court orders or regulatory requirements</li>
        <li>Protect our rights, property, or safety</li>
        <li>Prevent fraud or security threats</li>
        <li>Enforce our Terms and Conditions</li>
      </ul>

      <h5 className="font-semibold mt-3">3.4 Business Transfers</h5>
      <p>
        In the event of a merger, acquisition, or sale of assets, your information may be transferred to the successor organization. You will be notified of any such change.
      </p>

      <h5 className="font-semibold mt-3">3.5 With Your Consent</h5>
      <p>
        We may share information with other parties when you explicitly authorize us to do so.
      </p>

      <h5 className="font-semibold mt-3">3.6 Aggregated and Anonymized Data</h5>
      <p>
        We may share non-personal, aggregated, or anonymized data with vendors, partners, and researchers for analytics, market research, and platform improvement. This data cannot be used to identify you personally.
      </p>

      <h4 className="text-base font-semibold mt-4">4. DATA RETENTION</h4>
      <p>
        We retain your personal information for as long as necessary to provide services, comply with legal obligations, resolve disputes, and enforce our agreements.
      </p>
      <ul className="list-disc ml-6 space-y-1">
        <li><strong>Account Data:</strong> Retained while your account is active and for a reasonable period after closure</li>
        <li><strong>Transaction Records:</strong> Retained for at least 7 years for accounting and legal compliance</li>
        <li><strong>Communications:</strong> Retained for quality assurance and dispute resolution purposes</li>
        <li><strong>Marketing Data:</strong> Retained until you opt out or request deletion</li>
      </ul>
      <p>You may request deletion of your data at any time, subject to our legal and operational requirements.</p>

      <h4 className="text-base font-semibold mt-4">5. YOUR PRIVACY RIGHTS</h4>
      
      <h5 className="font-semibold mt-3">5.1 Access and Correction</h5>
      <p>
        You have the right to access your personal information and request corrections if it is inaccurate or incomplete. You can update most information through your account settings.
      </p>

      <h5 className="font-semibold mt-3">5.2 Data Portability</h5>
      <p>
        You may request a copy of your data in a structured, commonly used format.
      </p>

      <h5 className="font-semibold mt-3">5.3 Deletion</h5>
      <p>
        You may request deletion of your personal information, subject to legal retention requirements. Note that deletion may limit or prevent use of MyPlug services.
      </p>

      <h5 className="font-semibold mt-3">5.4 Marketing Opt-Out</h5>
      <p>You can opt out of promotional communications at any time by:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li>Using the unsubscribe link in emails</li>
        <li>Adjusting notification settings in your account</li>
        <li>Contacting us at privacy@myplug.co.ke</li>
      </ul>
      <p>You will continue to receive essential transactional messages (order confirmations, delivery updates, security alerts).</p>

      <h5 className="font-semibold mt-3">5.5 Cookies Management</h5>
      <p>
        You can control cookies through your browser settings. Note that disabling cookies may affect platform functionality.
      </p>

      <h5 className="font-semibold mt-3">5.6 Exercising Your Rights</h5>
      <p>
        To exercise any of these rights, contact us at privacy@myplug.co.ke with your request. We will respond within 30 days.
      </p>

      <h4 className="text-base font-semibold mt-4">6. DATA SECURITY</h4>
      <p>We implement industry-standard security measures to protect your information, including:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li>Encryption of data in transit and at rest</li>
        <li>Secure payment processing through certified providers</li>
        <li>Access controls and authentication systems</li>
        <li>Regular security audits and vulnerability assessments</li>
        <li>Employee training on data protection practices</li>
      </ul>
      <p>
        However, no system is completely secure. While we strive to protect your information, we cannot guarantee absolute security. You are responsible for maintaining the confidentiality of your account credentials.
      </p>

      <h4 className="text-base font-semibold mt-4">7. CHILDREN'S PRIVACY</h4>
      <p>
        MyPlug is not intended for individuals under 18 years of age. We do not knowingly collect personal information from minors without parental consent. If we discover that we have inadvertently collected information from a child under 18, we will delete it promptly.
      </p>

      <h4 className="text-base font-semibold mt-4">8. INTERNATIONAL DATA TRANSFERS</h4>
      <p>
        Your information may be transferred to and processed in countries outside Kenya where our service providers operate. We ensure that appropriate safeguards are in place to protect your information in accordance with this Privacy Policy.
      </p>

      <h4 className="text-base font-semibold mt-4">9. CHANGES TO THIS PRIVACY POLICY</h4>
      <p>We may update this Privacy Policy periodically to reflect changes in our practices, technology, or legal requirements. We will notify you of material changes via:</p>
      <ul className="list-disc ml-6 space-y-1">
        <li>Email notification to your registered address</li>
        <li>Prominent notice on the MyPlug platform</li>
        <li>In-app notifications</li>
      </ul>
      <p>Your continued use of MyPlug after changes are posted constitutes acceptance of the updated policy. We encourage you to review this policy regularly.</p>

      <h4 className="text-base font-semibold mt-4">10. THIRD-PARTY LINKS AND SERVICES</h4>
      <p>
        MyPlug may contain links to vendor websites, social media platforms, or other third-party services. We are not responsible for the privacy practices of these external sites. We encourage you to review their privacy policies before providing any personal information.
      </p>

      <h4 className="text-base font-semibold mt-4">11. COOKIES AND TRACKING TECHNOLOGIES</h4>
      
      <h5 className="font-semibold mt-3">11.1 Types of Cookies We Use</h5>
      <ul className="list-disc ml-6 space-y-1">
        <li><strong>Essential Cookies:</strong> Required for platform functionality and security</li>
        <li><strong>Performance Cookies:</strong> Help us understand how users interact with MyPlug</li>
        <li><strong>Functional Cookies:</strong> Remember your preferences and settings</li>
        <li><strong>Marketing Cookies:</strong> Deliver personalized advertisements and track campaign effectiveness</li>
      </ul>

      <h5 className="font-semibold mt-3">11.2 Managing Cookies</h5>
      <p>
        You can manage cookie preferences through your browser settings or our cookie consent tool. Blocking certain cookies may impact your experience on MyPlug.
      </p>

      <h4 className="text-base font-semibold mt-4">12. CONTACT US</h4>
      <p>If you have questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact us:</p>
      <div className="ml-6 space-y-2 mt-2">
        <p><strong>MyPlug Technologies Limited</strong></p>
        <p>Email: <a href="mailto:privacy@myplug.co.ke" className="text-blue-600 hover:underline">privacy@myplug.co.ke</a></p>
        <p>Support: <a href="mailto:support@myplug.co.ke" className="text-blue-600 hover:underline">support@myplug.co.ke</a></p>
        <p>Address: [Your Physical Address], Nairobi, Kenya</p>
        <p><strong>Data Protection Officer:</strong> <a href="mailto:dpo@myplug.co.ke" className="text-blue-600 hover:underline">dpo@myplug.co.ke</a></p>
      </div>

      <h4 className="text-base font-semibold mt-4">13. GOVERNING LAW</h4>
      <p>
        This Privacy Policy is governed by the laws of Kenya, including the Data Protection Act, 2019. Any disputes arising from this policy shall be subject to the exclusive jurisdiction of the courts of Kenya.
      </p>

      <p className="mt-6 font-semibold">
        By using MyPlug, you acknowledge that you have read, understood, and agree to this Privacy Policy.
      </p>
    </div>
  );
}
