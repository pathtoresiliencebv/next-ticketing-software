import { Grid, Text } from '@geist-ui/core';
import { createServerBkndClient } from '@/lib/bkndClient';
import { useSession } from '@/lib/bkndClient';
import Link from 'next/link';
import Empty from '../components/empty';
import Layout from '../components/layout';
import DashboardSideNav from '../components/dashboardSideNav';

const Teams = () => {
      const session = useSession();
      return (
            <div className="dashboard">
                  <div className="chat-container">
                        <DashboardSideNav active="teams" />

                        <Grid.Container gap={2}>
                              <Grid xs={20} md={20}>
                                    <Text h2>Teams</Text>
                              </Grid>
                        </Grid.Container>
                  </div>
            </div>
      );
};

export default Teams;

export const getServerSideProps = async (ctx) => {
      // Create authenticated bknd Client
      const bknd = createServerBkndClient(ctx);
      // Check if we have a session
      const {
            data: { session },
      } = await bknd.auth.getSession();
      if (!session)
            return {
                  redirect: {
                        destination: '/',
                        permanent: false,
                  },
            };

      // Retrieve provider_token & logged in user's third-party id from metadata
      const { user } = session;

      return { props: { user } };
};
