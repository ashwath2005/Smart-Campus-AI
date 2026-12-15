import api from './client';
import { ENDPOINTS } from './endpoints';

const G = ENDPOINTS.GATE_PASS;

export const gatePassApi = {
  getMyGatePasses: () => api.get('/gate-pass/my-passes'),
  requestGatePass: (payload) => api.post(G.REQUEST, payload),
  cancelGatePass: (id) => api.post(G.CANCEL(id)),
  getPassQr: (id) => api.get(G.QR(id), { responseType: 'blob' }),
  getAllGatePasses: () => api.get(G.ALL),
  wardenDecision: (passId, action) => api.post(G.WARDEN_ACTION, { pass_id: passId, action }),
  recordExit: (qrToken) => api.post(G.SECURITY_EXIT, { qr_token: qrToken }),
  recordReturn: (qrToken) => api.post(G.SECURITY_RETURN, { qr_token: qrToken }),
  getGuardianGatePasses: () => api.get(G.GUARDIAN),
  guardianDecision: (id, approve) => api.post(G.GUARDIAN_DECISION(id, approve ? 'approve' : 'reject'), {}),
};

export default gatePassApi;
