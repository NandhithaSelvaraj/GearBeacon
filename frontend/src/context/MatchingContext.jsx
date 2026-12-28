import { createContext, useContext, useState } from 'react';
import { DEFAULT_MATCH_WEIGHTS } from '../constants/enums';
import { todayIso } from '../utils/formatters';

const MatchingContext = createContext(null);

export function MatchingProvider({ children }) {
  const [searchCriteria, setSearchCriteria] = useState({
    vehicleId: '',
    vehicleCategory: 'car',
    vehicleMake: '',
    requestedServiceCategories: ['periodic_maintenance'],
    preferredDate: todayIso(),
    servicePreference: 'walk_in',
    coordinates: [77.6245, 12.9352],
    locationLabel: '',
    maxDistanceKm: 25,
    maxBudget: undefined,
    weights: { ...DEFAULT_MATCH_WEIGHTS },
    useAiRerank: false,
    issueDescription: '',
  });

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
