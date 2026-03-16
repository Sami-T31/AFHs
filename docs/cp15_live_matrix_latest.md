# CP15 Live Role Matrix Results

- Generated at: 2026-03-16T03:41:27.768Z
- Marker: `CP15_LIVE_mmsmzclx`
- Overall: **PASS**

| Area | Hospital | AFH | Pharmacy | Patient | Admin | Status |
|---|---|---|---|---|---|---|
| Auth login/logout + route guard | PASS | PASS | PASS | PASS | PASS | PASS |
| Profile read/write own role table | PASS | PASS | PASS | PASS | PASS | PASS |
| Referral send + inbox + status transitions | PASS | PASS | N/A | N/A | PASS | PASS |
| AVS send + incoming + review transitions | PASS | PASS | N/A | N/A | PASS | PASS |
| Prescription send + pharmacy status updates | PASS | PASS | PASS | N/A | PASS | PASS |
| Favorites add/remove + persistence isolation | N/A | N/A | N/A | PASS | PASS | PASS |
| Admin monitoring RPC access (`admin_*`) | N/A | N/A | N/A | N/A | PASS | PASS |
| Non-admin denied from admin RPC access | PASS | PASS | PASS | PASS | N/A | PASS |

## Notes
- [PASS] Auth login/logout + route guard / hospital: signIn + signOut succeeded
- [PASS] Auth login/logout + route guard / afh: signIn + signOut succeeded
- [PASS] Auth login/logout + route guard / pharmacy: signIn + signOut succeeded
- [PASS] Auth login/logout + route guard / patient: signIn + signOut succeeded
- [PASS] Auth login/logout + route guard / admin: signIn + signOut succeeded
- [PASS] Profile read/write own role table / hospital: hospital profile select/update succeeded
- [PASS] Profile read/write own role table / afh: afh profile select/update succeeded
- [PASS] Profile read/write own role table / pharmacy: pharmacy profile select/update succeeded
- [PASS] Profile read/write own role table / patient: patient profile select/update succeeded
- [PASS] Profile read/write own role table / admin: admin profile select/update succeeded
- [PASS] Referral send + inbox + status transitions / hospital: hospital send + status visibility succeeded
- [PASS] Referral send + inbox + status transitions / afh: AFH inbox + status update succeeded
- [PASS] Referral send + inbox + status transitions / admin: admin referral visibility succeeded
- [PASS] AVS send + incoming + review transitions / hospital: hospital AVS send + status visibility succeeded
- [PASS] AVS send + incoming + review transitions / afh: AFH AVS review updates succeeded
- [PASS] AVS send + incoming + review transitions / admin: admin AVS visibility succeeded
- [PASS] Prescription send + pharmacy status updates / hospital: hospital prescription send + status visibility succeeded
- [PASS] Prescription send + pharmacy status updates / afh: AFH linked prescription visibility succeeded
- [PASS] Prescription send + pharmacy status updates / pharmacy: pharmacy processing/filled updates succeeded
- [PASS] Prescription send + pharmacy status updates / admin: admin prescription visibility succeeded
- [PASS] Favorites add/remove + persistence isolation / patient: patient favorite add/read/delete + isolation check succeeded
- [PASS] Favorites add/remove + persistence isolation / admin: admin favorites visibility succeeded
- [PASS] Admin monitoring RPC access (`admin_*`) / admin: admin RPC access succeeded
- [PASS] Non-admin denied from admin RPC access / hospital: admin_workflow_counts denied as expected
- [PASS] Non-admin denied from admin RPC access / afh: admin_workflow_counts denied as expected
- [PASS] Non-admin denied from admin RPC access / pharmacy: admin_workflow_counts denied as expected
- [PASS] Non-admin denied from admin RPC access / patient: admin_workflow_counts denied as expected
