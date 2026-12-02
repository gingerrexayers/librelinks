import axios from 'axios';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';

const useLinks = (userId, { initialData, initialDataUpdatedAt } = {}) => {
  const fetchLinks = async () => {
    const response = await axios.get(`/api/links?userId=${userId}`);
    return response.data;
  };

  return useQuery({
    queryKey: ['links', userId],
    queryFn: fetchLinks,
    enabled: !!userId,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
    // Refresh cached HTML on arrival so newly published blocks are visible.
    refetchOnMount: 'always',
    initialData,
    initialDataUpdatedAt,
    onError: () => {
      toast.error('An error occurred');
    },
  });
};

export default useLinks;
