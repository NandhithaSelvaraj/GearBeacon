import { createContext, useContext, useState, useEffect } from 'react';
import { DEFAULT_MATCH_WEIGHTS } from '../constants/enums';
import { todayIso } from '../utils/formatters';

const MatchingContext = createContext(null);
const CRITERIA_STORAGE_KEY = 'gb_matching_criteria';

const DEFAULT_CRITERIA = {
  vehicleId: '',
  vehicleCategory: 'car',
  vehicleMake: '',
  requestedServiceCategories: ['periodic_maintenance'],
  serviceIds: [],
  preferredDate: todayIso(),
  servicePreference: 'walk_in',
  coordinates: [77.6245, 12.9352],
  locationLabel: '',
  maxDistanceKm: 25,
  maxBudget: undefined,
  weights: { ...DEFAULT_MATCH_WEIGHTS },
  useAiRerank: false,
  issueDescription: '',
};

export function MatchingProvider({ children }) {
  const [searchCriteria, setSearchCriteria] = useState(() => {
    try {
      const saved = sessionStorage.getItem(CRITERIA_STORAGE_KEY);
      if (saved) return { ...DEFAULT_CRITERIA, ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_CRITERIA;
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(CRITERIA_STORAGE_KEY, JSON.stringify(searchCriteria));
    } catch {
      // ignore storage errors
    }
  }, [searchCriteria]);

  const [matchResponse, setMatchResponse] = useState(null);
  const [activeRequestId, setActiveRequestId] = useState('');
  const [compareIds, setCompareIds] = useState([]);
  const [selectedBookingDraft, setSelectedBookingDraft] = useState(null);

  const toggleCompareId = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  };

  return (
    <MatchingContext.Provider
      value={{
        searchCriteria,
        setSearchCriteria,
        matchResponse,
        setMatchResponse,
        activeRequestId,
        setActiveRequestId,
        compareIds,
        setCompareIds,
        toggleCompareId,
        selectedBookingDraft,
        setSelectedBookingDraft,
      }}
    >
      {children}
    </MatchingContext.Provider>
  );
}

export function useMatching() {
  const ctx = useContext(MatchingContext);
  if (!ctx) throw new Error('useMatching must be used within MatchingProvider');
  return ctx;
}
