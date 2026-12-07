/**
 * SMS Notification Service
 * Supports Fast2SMS Developer API & graceful local simulation
 */

class SMSService {
  constructor() {
    this.apiKey = process.env.FAST2SMS_API_KEY;
  }

  getApiKey() {
    return process.env.FAST2SMS_API_KEY || this.apiKey;
  }

  async sendSMS(phoneNumber, message) {
    const cleanPhone = (phoneNumber || '').replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      console.log(`[SMS Service] Skipping SMS: Invalid phone number '${phoneNumber}'`);
      return { success: false, reason: 'Invalid phone number' };
    }

    const tenDigitPhone = cleanPhone.slice(-10);
    const key = this.getApiKey();

    if (!key) {
      console.log(`[SMS Service Simulated] To: +91 ${tenDigitPhone} | Message: ${message}`);
      return { success: true, simulated: true, message: 'Simulated (FAST2SMS_API_KEY not set)' };
    }

    try {
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          'authorization': key,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          route: 'q',
          message: message,
          language: 'english',
          flash: 0,
          numbers: tenDigitPhone
        })
      });

      const data = await res.json();
      if (data.return) {
        console.log(`[SMS Service] Real SMS sent to +91 ${tenDigitPhone}. Request ID:`, data.request_id);
        return { success: true, simulated: false, data };
      } else {
        // e.g. status_code 999: Fast2SMS requires initial ₹100 recharge for dev API
        console.log(`[SMS Service Note] Fast2SMS for +91 ${tenDigitPhone}: ${data.message || JSON.stringify(data)}. Logged notification locally.`);
        return { success: true, simulated: true, note: data.message };
      }
    } catch (err) {
      console.error(`[SMS Service Error] Could not reach Fast2SMS:`, err.message);
      return { success: false, error: err.message };
    }
  }

  async sendComplaintConfirmationSMS(complaint) {
    if (!complaint || !complaint.citizen_phone) return;
    const msg = `Civic Sense: Namaste ${complaint.citizen_name || 'Citizen'}, complaint #${complaint.id} (${complaint.category}) darj ho gayi hai. Priority: ${complaint.severity}. Status track karein: http://localhost:3000`;
    return this.sendSMS(complaint.citizen_phone, msg);
  }

  async sendComplaintResolvedSMS(complaint, remarks = '') {
    if (!complaint || !complaint.citizen_phone) return;
    const msg = `Civic Sense: Aapki complaint #${complaint.id} resolve kar di gayi hai! Remarks: ${remarks || 'Field repair verified by AI'}. Dhanyawad!`;
    return this.sendSMS(complaint.citizen_phone, msg);
  }
}

module.exports = new SMSService();
