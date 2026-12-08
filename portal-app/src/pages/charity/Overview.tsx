import { useUser } from '../../auth/AuthContext';
import { PageHead } from '../../ui/bits';

export default function CharityOverview() {
  const me = useUser();
  return (
    <>
      <PageHead label="Charity portal" title={me.name}>
        Gifts, pledges and reports to donors arrive in a later release.
      </PageHead>
      <section className="card">
        <p className="muted">
          Your account is set up. When a family names you in their giving, you will see it here, with their name only if they choose to share it.
        </p>
      </section>
    </>
  );
}
