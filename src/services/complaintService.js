/**
 * Complaint Service
 * Coordinates complaint lifecycle, state transitions, duplicate clustering, and resolution verification
 */

const storage = require('./storageService');
const aiService = require('./aiService');
const smsService = require('./smsService');

class ComplaintService {
  getNextComplaintId(existingComplaints) {
    let maxNum = 1000;
    for (const c of existingComplaints) {
      if (c.id && c.id.startsWith('CMP-')) {
        const num = parseInt(c.id.replace('CMP-', ''), 10);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
    return `CMP-${maxNum + 1}`;
  }

  getAllComplaints(filters = {}) {
    let complaints = storage.getComplaints();

    // Filter by status
    if (filters.status) {
      const s = filters.status.toLowerCase();
      if (s === 'pending') {
        complaints = complaints.filter(c => c.status === 'Submitted' || c.status === 'Assigned');
      } else {
        complaints = complaints.filter(c => c.status.toLowerCase().replace(/\s+/g, '_') === s || c.status.toLowerCase() === s);
      }
    }

    // Filter by category
    if (filters.category) {
      const cat = filters.category.toLowerCase();
      complaints = complaints.filter(c => c.category && c.category.toLowerCase().includes(cat));
    }

    // Filter by priority / severity
    if (filters.priority) {
      const prio = filters.priority.toLowerCase();
      complaints = complaints.filter(c => c.severity && c.severity.toLowerCase() === prio);
    }

    // Filter by department
    if (filters.department) {
      const dept = filters.department.toLowerCase();
      complaints = complaints.filter(c => c.department && c.department.toLowerCase().includes(dept));
    }

    // Search query
    if (filters.search) {
      const q = filters.search.toLowerCase();
      complaints = complaints.filter(
        c =>
          (c.id && c.id.toLowerCase().includes(q)) ||
          (c.description && c.description.toLowerCase().includes(q)) ||
          (c.address && c.address.toLowerCase().includes(q)) ||
          (c.citizen_name && c.citizen_name.toLowerCase().includes(q))
      );
    }

    // Sort: Most recently registered complaints first so newly reported items appear at top of queue
    complaints.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    return complaints;
  }

  getComplaintById(id) {
    const complaints = storage.getComplaints();
    const complaint = complaints.find(c => c.id.toLowerCase() === id.toLowerCase());
    if (!complaint) return null;

    // Attach linked duplicate details if any
    let linkedList = [];
    if (complaint.linked_complaints && complaint.linked_complaints.length > 0) {
      linkedList = complaints.filter(c => complaint.linked_complaints.includes(c.id));
    } else if (complaint.parent_complaint_id) {
      const parent = complaints.find(c => c.id === complaint.parent_complaint_id);
      if (parent) linkedList = [parent];
    }

    return {
      ...complaint,
      related_records: linkedList
    };
  }

  createComplaint(data) {
    const complaints = storage.getComplaints();

    const {
      description,
      latitude = 28.6139,
      longitude = 77.2090,
      address = 'Civic Area, New Delhi',
      citizen_name = 'Anonymous Citizen',
      citizen_phone = '',
      citizen_email = '',
      image_url = null,
      category = null
    } = data;

    if (!description || description.trim().length === 0) {
      throw new Error('Complaint description is required.');
    }

    // 1. Run AI analysis
    const aiAnalysis = aiService.analyzeComplaint(description, image_url, { latitude, longitude });

    // Respect manual category if provided by citizen
    const isManualCategory = Boolean(
      category &&
      typeof category === 'string' &&
      category.trim() &&
      category.trim().toLowerCase() !== 'auto'
    );
    const finalCategory = isManualCategory ? category.trim() : aiAnalysis.category;
    const finalDepartment = isManualCategory
      ? (aiService.DEPARTMENTS[finalCategory] || 'Municipal Grievance Cell')
      : aiAnalysis.department;

    // 2. Check duplicates against existing active complaints
    const tempComplaint = {
      description,
      category: finalCategory,
      latitude: Number(latitude),
      longitude: Number(longitude)
    };
    const duplicateCheck = aiService.checkDuplicate(tempComplaint, complaints);

    // 3. Generate Ticket ID
    const complaintId = this.getNextComplaintId(complaints);
    const now = new Date().toISOString();

    const timeline = [
      {
        status: 'Submitted',
        title: 'Complaint Submitted',
        description: 'Received via Civic Portal.',
        timestamp: now
      },
      {
        status: 'AI Verified',
        title: isManualCategory ? 'Category Selected by Citizen & AI Assessed' : 'AI Classification & Priority Assessed',
        description: `Categorized as ${finalCategory}${isManualCategory ? ' (Citizen Specified)' : ''} (${aiAnalysis.severity} Priority, Score: ${aiAnalysis.priority_score}/100, Confidence: ${Math.round(aiAnalysis.confidence * 100)}%).`,
        timestamp: now
      },
      {
        status: 'Assigned',
        title: `Auto-Routed to ${finalDepartment}`,
        description: `Work queue updated for municipal officer assignment.`,
        timestamp: now
      }
    ];

    const newComplaint = {
      id: complaintId,
      description: description.trim(),
      category: finalCategory,
      severity: aiAnalysis.severity,
      priority_score: aiAnalysis.priority_score,
      confidence: aiAnalysis.confidence,
      department: finalDepartment,
      manual_category: isManualCategory,
      reasoning: aiAnalysis.reasoning,
      risk_factors: aiAnalysis.risk_factors,
      latitude: Number(latitude),
      longitude: Number(longitude),
      address: address || 'Geolocated Municipal Point',
      citizen_name: citizen_name.trim() || 'Citizen',
      citizen_phone: citizen_phone.trim(),
      citizen_email: citizen_email.trim(),
      image_url: image_url || '/assets/presets/pothole_before.svg',
      after_image_url: null,
      status: 'Assigned',
      duplicates_count: 0,
      parent_complaint_id: duplicateCheck.is_duplicate ? duplicateCheck.primary_complaint_id : null,
      created_at: now,
      updated_at: now,
      timeline
    };

    // If duplicate, link to existing parent complaint
    if (duplicateCheck.is_duplicate) {
      const parent = complaints.find(c => c.id === duplicateCheck.primary_complaint_id);
      if (parent) {
        parent.duplicates_count = (parent.duplicates_count || 0) + 1;
        parent.linked_complaints = parent.linked_complaints || [];
        if (!parent.linked_complaints.includes(complaintId)) {
          parent.linked_complaints.push(complaintId);
        }
        // Boost parent priority if multiple citizens report same issue!
        parent.priority_score = Math.min(99, parent.priority_score + 5);
        if (parent.priority_score >= 88) parent.severity = 'CRITICAL';
        parent.timeline.push({
          status: parent.status,
          title: 'Related Report Clustered',
          description: `Duplicate report ${complaintId} linked (${Math.round(duplicateCheck.similarity_score * 100)}% match). Priority boosted.`,
          timestamp: now
        });
      }
    }

    complaints.unshift(newComplaint);
    storage.saveComplaints(complaints);

    // Asynchronously send SMS confirmation alert to citizen
    if (newComplaint.citizen_phone) {
      smsService.sendComplaintConfirmationSMS(newComplaint).catch(() => {});
    }

    return {
      complaint: newComplaint,
      duplicate_info: duplicateCheck
    };
  }

  updateStatus(id, newStatus, remarks = '', officerName = 'Municipal Officer') {
    const complaints = storage.getComplaints();
    const index = complaints.findIndex(c => c.id.toLowerCase() === id.toLowerCase());
    if (index === -1) return null;

    const complaint = complaints[index];
    const validStatuses = ['Submitted', 'Assigned', 'In Progress', 'Resolved'];
    if (!validStatuses.includes(newStatus)) {
      throw new Error(`Invalid status: ${newStatus}`);
    }

    complaint.status = newStatus;
    complaint.updated_at = new Date().toISOString();
    if (officerName) {
      complaint.assigned_officer = officerName;
    }

    complaint.timeline.push({
      status: newStatus,
      title: `Status Updated to ${newStatus}`,
      description: remarks || `Officer ${officerName} updated status to ${newStatus}.`,
      timestamp: new Date().toISOString()
    });

    storage.saveComplaints(complaints);
    return complaint;
  }

  resolveComplaint(id, resolutionData = {}) {
    const complaints = storage.getComplaints();
    const index = complaints.findIndex(c => c.id.toLowerCase() === id.toLowerCase());
    if (index === -1) return null;

    const complaint = complaints[index];
    const { remarks = 'Issue resolved and site restored.', after_image = null, officer_name = 'Inspector R. K. Verma' } = resolutionData;

    // Run AI Resolution Verification
    const verification = aiService.verifyResolution(complaint, {
      remarks,
      after_image: after_image || '/assets/presets/pothole_after.svg'
    });

    const now = new Date().toISOString();
    complaint.status = 'Resolved';
    complaint.after_image_url = verification.after_image_url;
    complaint.resolution_details = verification;
    complaint.updated_at = now;
    complaint.assigned_officer = officer_name;

    complaint.timeline.push({
      status: 'Resolved',
      title: 'Resolved & AI Verified',
      description: `Verified by AI (${Math.round(verification.confidence * 100)}% confidence). ${verification.notes}`,
      timestamp: now
    });

    storage.saveComplaints(complaints);

    // Asynchronously send SMS resolution alert to citizen
    if (complaint.citizen_phone) {
      smsService.sendComplaintResolvedSMS(complaint, remarks).catch(() => {});
    }

    return {
      complaint,
      verification,
      citizen_notification: {
        recipient: complaint.citizen_name,
        contact: complaint.citizen_phone || complaint.citizen_email || 'In-App Alert',
        message: `✅ Complaint ${complaint.id} Resolved: ${verification.notes}`,
        timestamp: now
      }
    };
  }

  getDashboardStats() {
    const complaints = storage.getComplaints();

    const total = complaints.length;
    const pending = complaints.filter(c => c.status === 'Submitted' || c.status === 'Assigned').length;
    const in_progress = complaints.filter(c => c.status === 'In Progress').length;
    const resolved = complaints.filter(c => c.status === 'Resolved').length;
    const high_priority = complaints.filter(c => c.severity === 'HIGH' || c.severity === 'CRITICAL').length;
    const critical = complaints.filter(c => c.severity === 'CRITICAL').length;

    const resolution_rate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    // Categories breakdown
    const category_counts = {};
    for (const c of complaints) {
      category_counts[c.category] = (category_counts[c.category] || 0) + 1;
    }

    // Departments breakdown
    const department_counts = {};
    for (const c of complaints) {
      if (!department_counts[c.department]) {
        department_counts[c.department] = { total: 0, active: 0, resolved: 0 };
      }
      department_counts[c.department].total += 1;
      if (c.status === 'Resolved') {
        department_counts[c.department].resolved += 1;
      } else {
        department_counts[c.department].active += 1;
      }
    }

    return {
      total_complaints: total,
      pending,
      in_progress,
      resolved,
      high_priority,
      critical,
      resolution_rate,
      category_distribution: category_counts,
      department_workload: department_counts
    };
  }

  resetSeed() {
    return storage.resetSeed();
  }
}

module.exports = new ComplaintService();
