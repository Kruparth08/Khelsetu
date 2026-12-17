import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Camera, KeyRound, Save, UserCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../contexts/AuthContext';
import {
  changePasswordFormSchema,
  deactivateAccountFormSchema,
} from '../../features/auth/authSchemas';
import { authService } from '../../services/authService';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 2 * 1024 * 1024;

export function ProfileSettingsPage() {
  const { user, setUser, roles, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({
    firstName: '',
    lastName: '',
    phoneNo: '',
    gender: '',
    dob: '',
    address: '',
    city: '',
    state: '',
    country: 'India',
    organizationName: '',
    organizationType: '',
    contactEmail: '',
    contactPhone: '',
    website: '',
    description: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    bloodGroup: '',
    medicalNotes: '',
    skills: '',
    availability: '',
    preferredRole: '',
    tshirtSize: '',
    volEmergencyPhone: '',
  });

  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [photoMsg, setPhotoMsg] = useState({ type: '', text: '' });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });
  const [deactError, setDeactError] = useState('');

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      phoneNo: user.phoneNo || '',
      gender: user.gender || '',
      dob: user.dob || '',
      address: user.address || '',
      city: user.city || '',
      state: user.state || '',
      country: user.country || 'India',
      organizationName: user.organizerProfile?.organizationName || '',
      organizationType: user.organizerProfile?.organizationType || '',
      contactEmail: user.organizerProfile?.contactEmail || '',
      contactPhone: user.organizerProfile?.contactPhone || '',
      website: user.organizerProfile?.website || '',
      description: user.organizerProfile?.description || '',
      emergencyContactName: user.participantProfile?.emergencyContactName || '',
      emergencyContactPhone: user.participantProfile?.emergencyContactPhone || '',
      bloodGroup: user.participantProfile?.bloodGroup || '',
      medicalNotes: user.participantProfile?.medicalNotes || '',
      skills: user.volunteerProfile?.skills || '',
      availability: user.volunteerProfile?.availability || '',
      preferredRole: user.volunteerProfile?.preferredRole || '',
      tshirtSize: user.volunteerProfile?.tshirtSize || '',
      volEmergencyPhone: user.volunteerProfile?.emergencyContactPhone || '',
    });
  }, [user]);

  const {
    register: regPwd,
    handleSubmit: handlePwdSubmit,
    reset: resetPwdForm,
    formState: { errors: pwdErrors, isSubmitting: changingPwd },
  } = useForm({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const {
    register: regDeact,
    handleSubmit: handleDeactSubmit,
    formState: { errors: deactErrors, isSubmitting: deactivating },
  } = useForm({
    resolver: zodResolver(deactivateAccountFormSchema),
    defaultValues: { password: '', reason: '' },
  });

  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ type: '', text: '' });

    try {
      const payload = {
        firstName: profileForm.firstName.trim(),
        lastName: profileForm.lastName.trim(),
        phoneNo: profileForm.phoneNo.trim(),
        gender: profileForm.gender || null,
        dob: profileForm.dob || null,
        address: profileForm.address.trim() || null,
        city: profileForm.city.trim() || null,
        state: profileForm.state.trim() || null,
        country: profileForm.country.trim() || 'India',
      };

      if (roles.includes('Organizer')) {
        payload.organizerProfile = {
          organizationName: profileForm.organizationName.trim() || undefined,
          organizationType: profileForm.organizationType.trim() || null,
          contactEmail: profileForm.contactEmail.trim() || null,
          contactPhone: profileForm.contactPhone.trim() || null,
          website: profileForm.website.trim() || null,
          description: profileForm.description.trim() || null,
        };
      }

      if (roles.includes('Participant')) {
        payload.participantProfile = {
          emergencyContactName: profileForm.emergencyContactName.trim() || null,
          emergencyContactPhone: profileForm.emergencyContactPhone.trim() || null,
          bloodGroup: profileForm.bloodGroup.trim() || null,
          medicalNotes: profileForm.medicalNotes.trim() || null,
        };
      }

      if (roles.includes('Volunteer')) {
        payload.volunteerProfile = {
          skills: profileForm.skills.trim() || null,
          availability: profileForm.availability.trim() || null,
          preferredRole: profileForm.preferredRole.trim() || null,
          tshirtSize: profileForm.tshirtSize || null,
          emergencyContactPhone: profileForm.volEmergencyPhone.trim() || null,
        };
      }

      const res = await authService.updateProfile(payload);
      setUser(res.data?.user);
      setProfileMsg({ type: 'success', text: res.message || 'Profile updated.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message });
    } finally {
      setSavingProfile(false);
    }
  }

  async function onPhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoMsg({ type: '', text: '' });

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setPhotoMsg({ type: 'error', text: 'Select a JPEG, PNG, or WebP image.' });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setPhotoMsg({ type: 'error', text: 'Profile photo must be 2 MB or smaller.' });
      return;
    }

    setUploadingPhoto(true);
    try {
      const res = await authService.uploadProfilePhoto(file);
      setUser(res.data?.user);
      await refreshUser();
      setPhotoMsg({ type: 'success', text: 'Profile photo updated.' });
    } catch (err) {
      setPhotoMsg({ type: 'error', text: err.message });
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function onChangePassword(data) {
    setPwdMsg({ type: '', text: '' });
    try {
      const res = await authService.changePassword(data);
      resetPwdForm();
      setPwdMsg({ type: 'success', text: res.message });
      setUser(null);
      navigate('/login', { replace: true });
    } catch (err) {
      setPwdMsg({ type: 'error', text: err.message });
    }
  }

  async function onDeactivate(data) {
    setDeactError('');
    try {
      await authService.deactivateAccount(data);
      setUser(null);
      navigate('/', { replace: true });
    } catch (err) {
      setDeactError(err.message);
    }
  }

  const updateField = (key) => (e) =>
    setProfileForm((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Profile Photo"
          subtitle="JPEG, PNG, or WebP (max 2 MB)"
          action={<UserCheck className="h-5 w-5 text-emerald-600" />}
        >
          <div className="flex flex-col items-center gap-4 text-center">
            {user?.profilePhoto ? (
              <img
                src={user.profilePhoto}
                alt={user.fullName}
                className="h-24 w-24 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-800">
                {user?.firstName?.[0]}
                {user?.lastName?.[0]}
              </div>
            )}
            <div>
              <p className="font-semibold text-slate-900">{user?.fullName}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
              <div className="mt-2 flex justify-center gap-1.5">
                {roles.map((r) => (
                  <StatusPill key={r} variant="info" label={r} />
                ))}
                <StatusPill
                  variant={user?.isVerified ? 'success' : 'warning'}
                  label={user?.isVerified ? 'Email Verified' : 'Unverified'}
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Camera className="h-4 w-4" />
              {uploadingPhoto ? 'Uploading...' : 'Upload New Photo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={onPhotoChange}
                disabled={uploadingPhoto}
                className="sr-only"
              />
            </label>
            {photoMsg.text && (
              <p
                className={`text-xs ${
                  photoMsg.type === 'success' ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {photoMsg.text}
              </p>
            )}
          </div>
        </Card>

        <div className="lg:col-span-2">
          <Card
            title="Account & Role Profile"
            subtitle="Update contact details, eligibility fields, and role metadata"
          >
            <form onSubmit={saveProfile} className="space-y-4">
              {profileMsg.text && (
                <div
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    profileMsg.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {profileMsg.text}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">First Name</label>
                  <input
                    type="text"
                    value={profileForm.firstName}
                    onChange={updateField('firstName')}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Last Name</label>
                  <input
                    type="text"
                    value={profileForm.lastName}
                    onChange={updateField('lastName')}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Phone Number</label>
                  <input
                    type="tel"
                    value={profileForm.phoneNo}
                    onChange={updateField('phoneNo')}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Gender</label>
                  <select
                    value={profileForm.gender}
                    onChange={updateField('gender')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Prefer not to specify</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Date of Birth</label>
                  <input
                    type="date"
                    value={profileForm.dob}
                    onChange={updateField('dob')}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">City</label>
                  <input
                    type="text"
                    value={profileForm.city}
                    onChange={updateField('city')}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">State</label>
                  <input
                    type="text"
                    value={profileForm.state}
                    onChange={updateField('state')}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Address</label>
                  <input
                    type="text"
                    value={profileForm.address}
                    onChange={updateField('address')}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {roles.includes('Organizer') && (
                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Organizer Profile
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Organization Name
                      </label>
                      <input
                        type="text"
                        value={profileForm.organizationName}
                        onChange={updateField('organizationName')}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Organization Type
                      </label>
                      <input
                        type="text"
                        value={profileForm.organizationType}
                        onChange={updateField('organizationType')}
                        placeholder="Club, Academy, Federation"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Public Contact Email
                      </label>
                      <input
                        type="email"
                        value={profileForm.contactEmail}
                        onChange={updateField('contactEmail')}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Website</label>
                      <input
                        type="url"
                        value={profileForm.website}
                        onChange={updateField('website')}
                        placeholder="https://example.org"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {roles.includes('Participant') && (
                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Participant &amp; Emergency Details
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Emergency Contact Name
                      </label>
                      <input
                        type="text"
                        value={profileForm.emergencyContactName}
                        onChange={updateField('emergencyContactName')}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Emergency Phone
                      </label>
                      <input
                        type="tel"
                        value={profileForm.emergencyContactPhone}
                        onChange={updateField('emergencyContactPhone')}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Blood Group</label>
                      <input
                        type="text"
                        value={profileForm.bloodGroup}
                        onChange={updateField('bloodGroup')}
                        placeholder="O+"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {roles.includes('Volunteer') && (
                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Volunteer Profile
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Skills</label>
                      <input
                        type="text"
                        value={profileForm.skills}
                        onChange={updateField('skills')}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Availability
                      </label>
                      <input
                        type="text"
                        value={profileForm.availability}
                        onChange={updateField('availability')}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Preferred Role
                      </label>
                      <input
                        type="text"
                        value={profileForm.preferredRole}
                        onChange={updateField('preferredRole')}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">T-Shirt Size</label>
                      <select
                        value={profileForm.tshirtSize}
                        onChange={updateField('tshirtSize')}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="">Select</option>
                        {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Change Password"
          subtitle="Revokes active sessions after password change"
          action={<KeyRound className="h-5 w-5 text-emerald-600" />}
        >
          <form onSubmit={handlePwdSubmit(onChangePassword)} className="space-y-3" noValidate>
            {pwdMsg.text && (
              <div
                className={`rounded-lg border px-3 py-2 text-sm ${
                  pwdMsg.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                {pwdMsg.text}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700">Current Password</label>
              <input
                type="password"
                {...regPwd('currentPassword')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {pwdErrors.currentPassword && (
                <p className="mt-1 text-xs text-rose-600">{pwdErrors.currentPassword.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">New Password</label>
              <input
                type="password"
                {...regPwd('newPassword')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {pwdErrors.newPassword && (
                <p className="mt-1 text-xs text-rose-600">{pwdErrors.newPassword.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Confirm New Password
              </label>
              <input
                type="password"
                {...regPwd('confirmPassword')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {pwdErrors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">{pwdErrors.confirmPassword.message}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={changingPwd}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {changingPwd ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </Card>

        <Card
          title="Deactivate Account"
          subtitle="Disable login access and revoke active sessions"
          action={<AlertTriangle className="h-5 w-5 text-rose-600" />}
        >
          <form onSubmit={handleDeactSubmit(onDeactivate)} className="space-y-3" noValidate>
            <p className="text-xs text-slate-600">
              Deactivating marks your account Inactive so historical event records remain intact.
              An administrator can reactivate your account later if needed.
            </p>
            {deactError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {deactError}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700">Reason (Optional)</label>
              <input
                type="text"
                {...regDeact('reason')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Confirm With Password
              </label>
              <input
                type="password"
                {...regDeact('password')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {deactErrors.password && (
                <p className="mt-1 text-xs text-rose-600">{deactErrors.password.message}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={deactivating}
              className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
            >
              {deactivating ? 'Deactivating...' : 'Deactivate My Account'}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
