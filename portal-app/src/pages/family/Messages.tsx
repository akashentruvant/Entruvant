import { api } from '../../data';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import Thread from '../../ui/Thread';

export default function Messages() {
  const { data, error } = useLoad(() => api.myFamily(), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Messages" title="Your family and your advisor">Everyone in your family and your advisor can read this thread.</PageHead>
      <Thread familyId={data.id} />
    </>
  );
}
