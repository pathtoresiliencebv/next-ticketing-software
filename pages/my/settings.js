import { Button, Text } from '@geist-ui/core';
import { createServerBkndClient } from '@/lib/bkndClient';
import { useSession, useBkndClient } from '@/lib/bkndClient';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useState } from 'react';
import AuthBox from '../../components/authBox';
import MiniSideNav from '../../components/miniSidebar';

const CustomerSettings = ({ ticketList }) => {
      const session = useSession();
      const router = useRouter();
      const [loading, setLoading] = useState(false);
      const bknd = useBkndClient();

      const createNewTicket = async () => {
            if (session) {
                  setLoading(true);
                  const { user } = session;
                  const { data: newTicket, error } = await bknd
                        .from('tickets')
                        .upsert({ userId: user.id, id: randomString(6, '#') })
                        .select();
                  if (!error) router.push(`/tickets/${newTicket[0].id}`);
                  setLoading(false);
            }
      };

      return (
            <div className="dashboard">
                  <div>
                        <Head>
                              <title>Chat</title>
                              <link rel="icon" href="/favicon.png" />
                        </Head>

                        {!session ? (
                              <AuthBox />
                        ) : (
                              <div
                                    className="chat-container"
                                    style={{ height: '100vh' }}
                              >
                                    <MiniSideNav />

                                    <div className="chat-box">
                                          <Text h4 style={{ fontWeight: 500 }}>
                                                Setting Page
                                          </Text>
                                          Work in progress
                                    </div>
                              </div>
                        )}
                  </div>
            </div>
      );
};

export default CustomerSettings;

export const getServerSideProps = async (ctx) => {
      // Create authenticated bknd Client
      const bknd = createServerBkndClient(ctx);
      // Check if we have a session

      let ticketList = [];
      const {
            data: { session },
      } = await bknd.auth.getSession();
      if (session) {
            const { user } = session;

            const { data: userObj, error: userError } = await bknd
                  .from('users')
                  .select(`email,id,role`)
                  .eq('id', user.id)
                  .single();
            const { role } = userObj;
            if (role !== 'customer')
                  return {
                        redirect: {
                              destination: '/dashboard',
                              permanent: false,
                        },
                  };

            const { data, error } = await bknd
                  .from('tickets')
                  .select(`*`)
                  .eq('userId', user.id);
            ticketList = data;
      }

      return { props: { ticketList } };
};
