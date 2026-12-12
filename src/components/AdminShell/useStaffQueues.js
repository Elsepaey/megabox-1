import { useQuery } from 'react-query';
import moderationAdmin from '../../services/admin/moderationAdmin';
import financeAdmin from '../../services/admin/financeAdmin';

// Pending counts for the review queues, read from each list's pagination
// total (limit 1). Shared by the sidebar badges and the overview page.
const OPTIONS = { retry: false, refetchOnWindowFocus: false, staleTime: 60_000 };

const pendingTotal = (fetcher) => async () => {
    const res = await fetcher({ status: 'pending', page: 1, limit: 1 });
    return res?.meta?.total ?? 0;
};

export default function useStaffQueues() {
    const reports = useQuery(['staff:queue:reports'], pendingTotal(moderationAdmin.listReports), OPTIONS);
    const complaints = useQuery(['staff:queue:complaints'], pendingTotal(moderationAdmin.listComplaints), OPTIONS);
    const withdrawals = useQuery(['staff:queue:withdrawals'], pendingTotal(financeAdmin.listWithdrawals), OPTIONS);

    return {
        reports: reports.data,
        complaints: complaints.data,
        withdrawals: withdrawals.data,
        isLoading: reports.isLoading || complaints.isLoading || withdrawals.isLoading,
    };
}
