import { useState, useEffect } from 'react';
import {
  Hospital,
  MapPin,
  CalendarDays,
  Clock,
  Users,
  Stethoscope,
  Search,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import {
  PageHeader,
  StatusBadge,
  AlertBanner,
  LoadingSpinner,
  EmptyState,
  Modal,
} from '../../components/common/UI';

export default function ExploreCampsPage() {
  const [camps, setCamps] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('');
  const [departmentId, setDepartmentId] = useState('');

  // 7-step Booking Wizard State
  const [selectedCamp, setSelectedCamp] = useState(null);
  const [step, setStep] = useState(2); // Step 1 is camp selection
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [campsRes, deptsRes] = await Promise.all([
        api.get('/camps', { params: { search, location, date, departmentId } }),
        api.get('/departments'),
      ]);
      setCamps(campsRes.data.data || []);
      setDepartments(deptsRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  const openBookingWizard = (camp) => {
    setSelectedCamp(camp);
    setStep(2);
    setSelectedDeptId('');
    setSelectedDoctor(null);
    setAvailableSlots([]);
    setSelectedSlot(null);
    setReason('');
    setBookingError('');
    setConfirmation(null);
  };

  const closeWizard = () => {
    setSelectedCamp(null);
    setConfirmation(null);
  };

  const loadDoctorSlots = async (doctor) => {
    setSelectedDoctor(doctor);
    setSelectedSlot(null);
    setSlotsLoading(true);
    setBookingError('');
    try {
      const res = await api.get(`/doctors/${doctor.id}/slots`, {
        params: { campId: selectedCamp.id },
      });
      setAvailableSlots(res.data.data || []);
      setStep(4);
    } catch (err) {
      setBookingError(getErrorMessage(err));
    } finally {
      setSlotsLoading(false);
    }
  };

  const handleConfirmBooking = async () => {
    if (!selectedSlot) return;
    setBookingLoading(true);
    setBookingError('');
    try {
      const res = await api.post('/appointments', {
        camp_id: selectedCamp.id,
        department_id: selectedDeptId,
        doctor_id: selectedDoctor.id,
        slot_id: selectedSlot.id,
        reason,
      });
      setConfirmation(res.data.data);
      loadData();
    } catch (err) {
      setBookingError(getErrorMessage(err));
    } finally {
      setBookingLoading(false);
    }
  };

  const matchingDoctors =
    selectedCamp?.doctors?.filter((d) => d.department_id === selectedDeptId) || [];

  return (
    <div>
      <PageHeader
        title="Explore Health Camps"
        subtitle="Discover upcoming community health camps and book your doctor appointment."
        icon={Hospital}
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {/* Search & Filter Bar */}
      <form onSubmit={handleFilterSubmit} className="card p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className="input-field pl-9"
            placeholder="Search camp or services..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <input
          className="input-field"
          placeholder="Filter by location..."
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
        <input
          type="date"
          className="input-field"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <select
          className="input-field"
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary flex-1">
            Apply
          </button>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setLocation('');
              setDate('');
              setDepartmentId('');
              setTimeout(loadData, 0);
            }}
            className="btn-secondary"
          >
            Reset
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingSpinner label="Finding health camps..." />
      ) : camps.length === 0 ? (
        <EmptyState
          icon={Hospital}
          title="No health camps match your filters"
          description="Try clearing your search filters or check back later for newly scheduled community camps."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {camps.map((camp) => (
            <div key={camp.id} className="card-hover p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-mono text-teal-400">{camp.camp_code}</span>
                    <h3 className="text-lg font-bold text-slate-100 mt-0.5">{camp.name}</h3>
                  </div>
                  <StatusBadge status={camp.status} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300">
                  <p className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-teal-400 shrink-0" />
                    <span>{camp.location}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>{String(camp.camp_date).split('T')[0]}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      {String(camp.start_time).slice(0, 5)} – {String(camp.end_time).slice(0, 5)}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      Available Capacity: <strong>{camp.remaining_capacity}</strong> / {camp.max_capacity}
                    </span>
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1.5">Available Departments</p>
                  <div className="flex flex-wrap gap-1.5">
                    {camp.departments?.map((d) => (
                      <span
                        key={d.id}
                        className="px-2.5 py-1 rounded-md text-xs bg-slate-800/90 border border-slate-700 text-slate-200"
                      >
                        {d.name}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Participating Doctors</p>
                  {camp.doctors?.length > 0 ? (
                    <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                      {camp.doctors.map((doc) => (
                        <span key={doc.id} className="inline-flex items-center gap-1 text-sky-300">
                          <Stethoscope className="w-3.5 h-3.5" />
                          {doc.full_name} ({doc.department_name})
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Doctors being assigned</p>
                  )}
                </div>

                <div className="rounded-lg bg-[#091224] border border-slate-800 p-3 text-xs">
                  <p className="text-slate-400">
                    <strong className="text-slate-200">Services:</strong> {camp.services_offered}
                  </p>
                  <p className="text-slate-400 mt-1">
                    <strong className="text-slate-200">Registration Deadline:</strong>{' '}
                    {new Date(camp.registration_deadline).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  {camp.is_registration_open
                    ? 'Open for registration'
                    : camp.remaining_capacity === 0
                    ? 'Camp Full'
                    : 'Registration Closed'}
                </span>
                <button
                  disabled={!camp.is_registration_open}
                  onClick={() => openBookingWizard(camp)}
                  className="btn-primary"
                >
                  Book Appointment <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Multi-step Appointment Booking Modal */}
      <Modal
        open={Boolean(selectedCamp)}
        onClose={closeWizard}
        title={confirmation ? 'Appointment Confirmed' : `Book Appointment — ${selectedCamp?.name || ''}`}
      >
        {confirmation ? (
          <div className="space-y-5 text-center py-2">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-xl font-bold text-slate-100">Booking Successful!</h4>
              <p className="text-sm text-slate-400 mt-1">
                Your slot has been reserved and a unique camp token has been generated.
              </p>
            </div>
            <div className="rounded-xl bg-[#091224] border border-slate-800 p-5 text-left grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-400">Appointment ID</p>
                <p className="font-mono font-semibold text-teal-300">{confirmation.appointment_code}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Camp Token Number</p>
                <p className="text-lg font-bold text-emerald-400">Token #{confirmation.token_number}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Permanent Patient ID</p>
                <p className="font-mono text-slate-200">{confirmation.patient_code}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Doctor & Department</p>
                <p className="text-slate-200">{confirmation.doctor_name}</p>
                <p className="text-xs text-slate-400">{confirmation.department_name}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-slate-400">Date & Slot Time</p>
                <p className="text-slate-200">
                  {String(confirmation.appointment_date).split('T')[0]} · {String(confirmation.start_time).slice(0, 5)} –{' '}
                  {String(confirmation.end_time).slice(0, 5)}
                </p>
              </div>
            </div>
            <button onClick={closeWizard} className="btn-primary w-full">
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <AlertBanner type="error" message={bookingError} onClose={() => setBookingError('')} />

            {/* Step Indicators */}
            <div className="flex items-center justify-between text-xs bg-[#091224] rounded-lg p-3 border border-slate-800">
              <span className={step >= 2 ? 'text-teal-400 font-semibold' : 'text-slate-500'}>1. Department</span>
              <span className={step >= 3 ? 'text-teal-400 font-semibold' : 'text-slate-500'}>2. Doctor</span>
              <span className={step >= 4 ? 'text-teal-400 font-semibold' : 'text-slate-500'}>3. Time Slot</span>
              <span className={step >= 5 ? 'text-teal-400 font-semibold' : 'text-slate-500'}>4. Confirm</span>
            </div>

            {step === 2 && (
              <div className="space-y-3">
                <p className="text-sm font-medium text-slate-200">Select a Department at {selectedCamp?.name}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedCamp?.departments?.map((dept) => (
                    <button
                      key={dept.id}
                      onClick={() => {
                        setSelectedDeptId(dept.id);
                        setStep(3);
                      }}
                      className={`p-4 rounded-xl border text-left transition-colors ${
                        selectedDeptId === dept.id
                          ? 'border-teal-500 bg-teal-500/10'
                          : 'border-slate-800 bg-[#091224] hover:border-teal-500/50'
                      }`}
                    >
                      <p className="font-semibold text-slate-100">{dept.name}</p>
                      <p className="text-xs text-slate-400 mt-0.5">Code: {dept.code}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-200">Select Participating Doctor</p>
                  <button onClick={() => setStep(2)} className="text-xs text-teal-400 flex items-center gap-1">
                    <ArrowLeft className="w-3.5 h-3.5" /> Change Department
                  </button>
                </div>
                {matchingDoctors.length === 0 ? (
                  <p className="text-sm text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
                    No approved doctors are currently assigned to this department in this camp.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {matchingDoctors.map((doc) => (
                      <button
                        key={doc.id}
                        disabled={slotsLoading}
                        onClick={() => loadDoctorSlots(doc)}
                        className="w-full p-4 rounded-xl border border-slate-800 bg-[#091224] hover:border-teal-500/50 text-left flex items-center justify-between"
                      >
                        <div>
                          <p className="font-semibold text-slate-100">{doc.full_name}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {doc.qualification} · {doc.years_of_experience} yrs exp
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-teal-400" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-200">
                    Available Slots — {selectedDoctor?.full_name}
                  </p>
                  <button onClick={() => setStep(3)} className="text-xs text-teal-400 flex items-center gap-1">
                    <ArrowLeft className="w-3.5 h-3.5" /> Change Doctor
                  </button>
                </div>
                {slotsLoading ? (
                  <LoadingSpinner label="Checking doctor schedule..." />
                ) : availableSlots.length === 0 ? (
                  <p className="text-sm text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
                    No unbooked time slots are available for this doctor at this camp yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                    {availableSlots.map((slot) => (
                      <button
                        key={slot.id}
                        onClick={() => {
                          setSelectedSlot(slot);
                          setStep(5);
                        }}
                        className="p-3 rounded-lg border border-slate-800 bg-[#091224] hover:border-teal-500 text-left"
                      >
                        <p className="text-xs text-slate-400">{String(slot.slot_date).split('T')[0]}</p>
                        <p className="text-sm font-semibold text-teal-300 mt-0.5">
                          {String(slot.start_time).slice(0, 5)} – {String(slot.end_time).slice(0, 5)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-200">Review & Confirm Appointment</p>
                  <button onClick={() => setStep(4)} className="text-xs text-teal-400 flex items-center gap-1">
                    <ArrowLeft className="w-3.5 h-3.5" /> Change Slot
                  </button>
                </div>
                <div className="rounded-xl bg-[#091224] border border-slate-800 p-4 space-y-2 text-sm">
                  <p><span className="text-slate-400">Camp:</span> {selectedCamp?.name}</p>
                  <p><span className="text-slate-400">Doctor:</span> {selectedDoctor?.full_name}</p>
                  <p>
                    <span className="text-slate-400">Date & Time:</span>{' '}
                    {String(selectedSlot?.slot_date).split('T')[0]} at {String(selectedSlot?.start_time).slice(0, 5)}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Chief Complaint / Reason for Visit (Optional)
                  </label>
                  <textarea
                    rows={3}
                    className="input-field"
                    placeholder="Briefly describe your symptoms or checkup purpose..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>
                <button
                  disabled={bookingLoading}
                  onClick={handleConfirmBooking}
                  className="btn-primary w-full"
                >
                  {bookingLoading ? 'Booking slot...' : 'Confirm Appointment'}
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
