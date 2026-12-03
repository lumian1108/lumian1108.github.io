(() => {
    const auth = firebase.auth();
    const form = document.getElementById('adminLoginForm');
    const password = document.getElementById('adminPw');
    const loginButton = document.getElementById('adminLoginButton');
    const message = document.getElementById('adminLoginMessage');
    const dashboard = document.getElementById('dashboardSection');
    const email = document.getElementById('adminEmail');
    const emailSetup = document.getElementById('adminEmailSetup');
    const passwordForm = document.getElementById('adminPasswordChange');
    const accountKey = 'lumian.admin.email';
    let rememberedEmail = '';
    try { rememberedEmail = localStorage.getItem(accountKey) || ''; } catch {}
    if (emailSetup) {
        emailSetup.hidden = Boolean(rememberedEmail);
        email.required = !rememberedEmail;
        document.getElementById('adminChangeAccount').onclick = () => {
            rememberedEmail = '';
            try { localStorage.removeItem(accountKey); } catch {}
            emailSetup.hidden = false;
            email.required = true;
            email.focus();
        };
    }

    let stopWatchingAccess;
    let dashboardOpened = false;
    let signedOutMessage = '';

    async function endSession(reason = '') {
        signedOutMessage = reason;
        stopWatchingAccess?.();
        stopWatchingAccess = undefined;
        if (dashboardOpened) {
            dashboard.classList.add('hidden');
            document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
            database.goOffline();
        }
        try {
            await auth.signOut();
        } catch {
            document.getElementById('loginSection').classList.remove('hidden');
            message.textContent = '로그아웃을 완료하지 못했습니다. 이 탭을 닫고 다시 접속해 주세요.';
        }
    }

    window.logout = () => endSession();

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (loginButton.disabled) return;
        loginButton.disabled = true;
        message.textContent = '로그인 중입니다.';
        try {
            // Use session storage for administrator sign-in.
            await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
            await auth.signInWithEmailAndPassword(
                rememberedEmail || email.value.trim(),
                password.value
            );
        } catch (error) {
            loginButton.disabled = false;
            message.textContent = error.code === 'auth/network-request-failed'
                ? '인터넷 연결을 확인하고 다시 시도해 주세요.'
                : '로그인할 수 없습니다. 비밀번호를 확인하거나 계정 다시 연결을 눌러 주세요.';
        } finally {
            password.value = '';
        }
    });

    if (passwordForm) {
        const current = document.getElementById('adminCurrentPassword');
        const next = document.getElementById('adminNewPassword');
        const status = document.getElementById('adminPasswordStatus');
        const submit = passwordForm.querySelector('[type=submit]');
        passwordForm.addEventListener('submit', async event => {
            event.preventDefault();
            const user = auth.currentUser;
            if (!dashboardOpened || !user?.email || submit.disabled) return;
            submit.disabled = true;
            status.textContent = '비밀번호를 바꾸는 중입니다.';
            try {
                const credential = firebase.auth.EmailAuthProvider.credential(user.email, current.value);
                await user.reauthenticateWithCredential(credential);
                await user.updatePassword(next.value);
                status.textContent = '비밀번호를 바꿨습니다. 다음 로그인부터 새 비밀번호를 입력하세요.';
            } catch (error) {
                status.textContent = error.code === 'auth/weak-password'
                    ? '더 긴 새 비밀번호를 입력해 주세요.'
                    : '비밀번호를 바꾸지 못했습니다. 현재 비밀번호를 확인해 주세요.';
            } finally {
                passwordForm.reset();
                submit.disabled = false;
            }
        });
    }

    auth.onAuthStateChanged(user => {
        stopWatchingAccess?.();
        stopWatchingAccess = undefined;
        if (!user) {
            // A fresh document discards private snapshots, DOM and listeners.
            if (dashboardOpened) {
                location.reload();
                return;
            }
            loginButton.disabled = false;
            message.textContent = signedOutMessage;
            signedOutMessage = '';
            return;
        }

        loginButton.disabled = true;
        message.textContent = '관리자 권한을 확인하는 중입니다.';
        const access = database.ref('adminAccess/' + user.uid);
        stopWatchingAccess = () => access.off('value', handleAccess);
        access.on('value', handleAccess, () => {
            if (auth.currentUser?.uid === user.uid) {
                void endSession('관리자 권한을 확인하지 못했습니다. 연결과 권한 설정을 확인해 주세요.');
            }
        });

        function handleAccess(snapshot) {
            if (auth.currentUser?.uid !== user.uid) return;
            if (snapshot.val() !== true) {
                void endSession('이 계정에는 관리자 권한이 없습니다.');
                return;
            }
            if (dashboardOpened) return;
            dashboardOpened = true;
            if (emailSetup && user.email && user.providerData.some(provider => provider.providerId === 'password')) {
                try { localStorage.setItem(accountKey, user.email); } catch {}
            }
            document.getElementById('loginSection').classList.add('hidden');
            dashboard.classList.remove('hidden');
            showAdminView('calendar');
            loadBookings();
            loadBookingSettings();
        }
    }, () => {
        message.textContent = '로그인 상태를 확인하지 못했습니다. 페이지를 새로고침해 주세요.';
    });
})();
