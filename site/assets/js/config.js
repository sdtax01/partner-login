/* Site configuration — edit here, no other file needs changing.
   apiBase:   Supabase Edge Functions URL, e.g. https://<project-ref>.supabase.co/functions/v1
              Enables partner applications, application-status tracking and (with consent) first-party analytics.
              While empty: the application form says plainly that nothing is saved and offers WhatsApp; analytics does nothing.
   formEndpoint: enquiry endpoint. Set to apiBase + '/enquiry' to store enquiries in the backend (or any form-backend URL).
              While empty, forms hand the filled enquiry to WhatsApp instead (no data is stored or faked).
   trackingEnabled: set false to switch analytics off entirely. */
window.SDT_CONFIG = {
  whatsapp: '917030827708',
  email: 'accounts@shreedigitax.com',
  formEndpoint: 'https://futkyvvtxsxwuywxoraj.supabase.co/functions/v1/enquiry',
  apiBase: 'https://futkyvvtxsxwuywxoraj.supabase.co/functions/v1/enquiry',
  trackingEnabled: true
};
