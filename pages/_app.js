import '../styles/globals.scss';
import { GeistProvider, CssBaseline } from '@geist-ui/core';
import { BkndProvider, createBrowserBkndClient } from '@/lib/bkndClient';
import { useEffect, useRef, useState } from 'react';
import { randomColor, randomString } from '../config/functions';
import { useRouter } from 'next/router';

import NProgress from 'nprogress';
import 'nprogress/nprogress.css';

function MyApp({ Component, pageProps }) {
      const [bknd] = useState(() => createBrowserBkndClient());
      const router = useRouter();

      const dataFetchedRef = useRef(false);

      useEffect(() => {
            const handleStart = (url) => {
                  NProgress.start();
            };

            const handleStop = () => {
                  NProgress.done();
            };

            router.events.on('routeChangeStart', handleStart);
            router.events.on('routeChangeComplete', handleStop);
            router.events.on('routeChangeError', handleStop);

            return () => {
                  router.events.off('routeChangeStart', handleStart);
                  router.events.off('routeChangeComplete', handleStop);
                  router.events.off('routeChangeError', handleStop);
            };
      }, [router]);

      useEffect(() => {
            if (dataFetchedRef.current) return;
            dataFetchedRef.current = true;
            checkUser();
      });
      async function checkUser() {
            // const { data } = await bknd.auth.getUser();
            const { data: userSession } = await bknd.auth.getSession();
            if (userSession?.session) {
                  const { user } = userSession?.session;
                  const { data: users, error } = await bknd
                        .from('users')
                        .select(`email,id`)
                        .eq('id', user.id)
                        .single();
                  if (!users) {
                        let ipInfo = {};

                        try {
                              const res = await fetch(`/api/ipInfo`, {
                                    method: 'GET',
                              });
                              const data = await res.json();
                              ipInfo = data;
                        } catch (err) {
                              console.log('No ip info');
                        }

                        const { data: newUserObj, error } = await bknd
                              .from('users')
                              .upsert({
                                    id: user.id,
                                    email: user.email,
                                    ipInfo,
                                    idString: randomString(8, 'a#'),
                                    avatarColor: randomColor(),
                              })
                              .select();
                  }
            }
      }

      return (
            <GeistProvider themeType="light">
                  <CssBaseline />
                  <BkndProvider client={bknd}>
                        <Component {...pageProps} />
                  </BkndProvider>
            </GeistProvider>
      );
}
export default MyApp;
