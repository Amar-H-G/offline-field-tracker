import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { VisitsProvider } from '../hooks/useVisits';
import { LogVisitScreen } from '../screens/LogVisitScreen';
import { TodayVisitsScreen } from '../screens/TodayVisitsScreen';

export type RootStackParamList = {
  TodayVisits: undefined;
  LogVisit: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  return (
    <VisitsProvider>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="TodayVisits"
          screenOptions={{
            headerStyle: { backgroundColor: '#0F172A' },
            headerTintColor: '#FFFFFF',
            headerTitleStyle: { fontWeight: '700' },
            animation: 'slide_from_right',
          }}>
          <Stack.Screen
            name="TodayVisits"
            component={TodayVisitsScreen}
            options={{ title: "Today's Visits" }}
          />
          <Stack.Screen
            name="LogVisit"
            component={LogVisitScreen}
            options={{ title: 'Log Shop Visit' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </VisitsProvider>
  );
}
