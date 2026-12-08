import { useState } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import Thread from '../../ui/Thread';

export default function Messages() {
  const me = useUser();
  const [tab, setTab] = useState<'family' | 'private'>('family');
  const { data, error } = useLoad(async () => {
    const f = await api.myFamily();
    return { f, advisor: await api.userName(f.advisorId) };
  }, []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Messages" title="Your family and your advisor" />
      <div className="tabs wide" role="tablist">
        <button role="tab" aria-selected={tab === 'family'} className={tab === 'family' ? 'on' : ''} onClick={() => setTab('family')}>Family thread</button>
        <button role="tab" aria-selected={tab === 'private'} className={tab === 'private' ? 'on' : ''} onClick={() => setTab('private')}>Just me and {data.advisor.split(' ')[0]}</button>
      </div>
      {tab === 'family'
        ? <Thread key="f" familyId={data.f.id} note={`Everyone in ${data.f.name} and ${data.advisor} can read this.`} />
        : <Thread key="p" familyId={data.f.id} privateTo={me.id} note={`Only you and ${data.advisor} can read this. Nobody else in your family sees it.`} />}
    </>
  );
}
